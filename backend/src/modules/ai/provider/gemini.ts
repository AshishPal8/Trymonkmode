// The only file that talks to Google Gemini. Features call `generateJson` or
// `generateText`; switching providers later means changing just this file.
//
// How a call works:
//  1. We send a system instruction (the rules), the user's prompt, and, for
//     JSON, a schema that tells Gemini the exact shape to answer in.
//  2. Gemini answers. We read the token counts (that's what we pay for).
//  3. For JSON we parse the answer and check it with zod: the model can still
//     get things wrong, so we never trust it blindly.
//  4. Temporary failures (rate limit, server error, bad JSON) get one retry,
//     on the fallback model if the first one was overloaded.

import { ApiError, FinishReason, GoogleGenAI, ThinkingLevel, type Content } from "@google/genai";
import * as z from "zod/v4";
import { env } from "../../../config/env.js";
import { AiUnavailableError, AppError, BadRequestError } from "../../../utils/errors.js";

const TIMEOUT_MS = 20_000;
/** A streamed answer keeps the connection open while it writes. */
const STREAM_TIMEOUT_MS = 90_000;
const RETRY_DELAY_MS = 800;

export type Thinking = "minimal" | "low" | "medium" | "high";

export type AiCallOptions = {
  model: string;
  system: string;
  prompt: string;
  maxOutputTokens?: number;
  /** How much the model reasons before answering. More = better answers, slower, costs more. */
  thinking?: Thinking;
  temperature?: number;
  /** Used for the retry when `model` is overloaded or rate limited. */
  fallbackModel?: string;
  /** Gemini-side tools, e.g. { urlContext: {} } to let the model read a web page itself. */
  tools?: Record<string, unknown>[];
};

export type AiCallResult<T> = {
  data: T;
  model: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
};

/** Token counts of a call that failed after Gemini already billed it (e.g. bad JSON). */
export class AiCallFailed extends Error {
  constructor(
    readonly cause: Error,
    readonly inputTokens: number,
    readonly outputTokens: number,
    /** The user stopped it after we paid for the call: their credits are still used. */
    readonly charge = false,
  ) {
    super(cause.message);
  }
}

let client: GoogleGenAI | null = null;

export const isAiConfigured = () => Boolean(env.GEMINI_API_KEY);

function getClient(): GoogleGenAI {
  if (!env.GEMINI_API_KEY) throw new AiUnavailableError("AI isn't set up yet.");
  client ??= new GoogleGenAI({ apiKey: env.GEMINI_API_KEY, httpOptions: { timeout: TIMEOUT_MS } });
  return client;
}

const THINKING_LEVEL: Record<Thinking, ThinkingLevel> = {
  minimal: ThinkingLevel.MINIMAL,
  low: ThinkingLevel.LOW,
  medium: ThinkingLevel.MEDIUM,
  high: ThinkingLevel.HIGH,
};

// JSON Schema keys Gemini understands. Others (maxLength, pattern...) are
// dropped before sending; zod still enforces them on our side.
const SCHEMA_KEYS = new Set([
  "type", "format", "title", "description", "enum", "items", "prefixItems",
  "minItems", "maxItems", "minimum", "maximum", "anyOf", "oneOf",
  "properties", "additionalProperties", "required", "propertyOrdering",
]);

function geminiSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(geminiSchema);
  if (!node || typeof node !== "object") return node;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node)) {
    if (!SCHEMA_KEYS.has(key)) continue;
    // `properties` maps field names to schemas: keep every field name.
    out[key] =
      key === "properties"
        ? Object.fromEntries(Object.entries(value as object).map(([k, v]) => [k, geminiSchema(v)]))
        : geminiSchema(value);
  }
  // Without this Gemini may write fields in any order (often A-Z). Keeping our
  // order means a streamed answer shows each item's title before its details.
  if (out.properties && !out.propertyOrdering) out.propertyOrdering = Object.keys(out.properties as object);
  return out;
}

const isRetryable = (err: unknown) =>
  err instanceof ApiError
    ? err.status === 429 || err.status >= 500
    : !(err instanceof AiCallFailed) && !(err instanceof AppError); // network error or timeout

const BLOCKED = new Set<string>([
  FinishReason.SAFETY,
  FinishReason.BLOCKLIST,
  FinishReason.PROHIBITED_CONTENT,
  FinishReason.SPII,
]);

async function callOnce(opts: AiCallOptions, model: string, json?: { schema: unknown }) {
  const started = Date.now();
  const isGemini3 = model.startsWith("gemini-3");
  const response = await getClient().models.generateContent({
    model,
    contents: opts.prompt,
    config: {
      systemInstruction: opts.system,
      maxOutputTokens: opts.maxOutputTokens ?? 4096,
      temperature: opts.temperature,
      // Thinking level is a Gemini 3 setting; older models use their default.
      ...(isGemini3 ? { thinkingConfig: { thinkingLevel: THINKING_LEVEL[opts.thinking ?? "low"] } } : {}),
      ...(json ? { responseMimeType: "application/json", responseJsonSchema: json.schema } : {}),
      ...(opts.tools?.length ? { tools: opts.tools } : {}),
    },
  });

  const usage = response.usageMetadata;
  const inputTokens = usage?.promptTokenCount ?? 0;
  // Thinking tokens are billed as output.
  const outputTokens = (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0);
  const fail = (err: Error) => new AiCallFailed(err, inputTokens, outputTokens);

  const finish = response.candidates?.[0]?.finishReason;
  if (response.promptFeedback?.blockReason || (finish && BLOCKED.has(finish))) {
    throw fail(new BadRequestError("AI couldn't help with that text. Try rewording it."));
  }
  if (finish === FinishReason.MAX_TOKENS) {
    throw fail(new BadRequestError("That's too much for one go. Try a shorter text."));
  }
  const text = response.text?.trim();
  if (!text) throw fail(new AiUnavailableError("AI gave an empty answer. Please try again."));

  return { text, inputTokens, outputTokens, latencyMs: Date.now() - started, fail };
}

const isBusy = (err: unknown) => err instanceof ApiError && (err.status === 429 || err.status >= 500);

/** Model for the second try: the fallback if the first model was busy. */
function retryModel(opts: AiCallOptions, err: unknown): string {
  if (isBusy(err)) {
    console.warn(`⚠️ [AI] ${opts.model} is busy (${(err as ApiError).status}); retrying${opts.fallbackModel ? ` on ${opts.fallbackModel}` : ""}.`);
    if (opts.fallbackModel) return opts.fallbackModel;
  }
  return opts.model;
}

async function withRetry<T>(opts: AiCallOptions, run: (model: string) => Promise<T>): Promise<{ value: T; model: string }> {
  try {
    return { value: await run(opts.model), model: opts.model };
  } catch (err) {
    if (!isRetryable(err)) throw err;
    const model = retryModel(opts, err);
    await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    return { value: await run(model), model };
  }
}

function toAppError(err: unknown): Error {
  if (err instanceof AiCallFailed) return err;
  if (err instanceof AiUnavailableError) return err;
  if (err instanceof ApiError) {
    // 400/403/404 mean our setup is wrong (bad key, unknown model): log it loudly.
    if (isBusy(err)) console.warn(`⚠️ [AI] Gemini still busy (${err.status}).`);
    else console.error(`❌ [AI] Gemini rejected the request (${err.status}): ${err.message}`);
    return new AiUnavailableError();
  }
  console.error("❌ [AI] Gemini call failed:", err instanceof Error ? err.message : err);
  return new AiUnavailableError();
}

/** Plain-text answer (e.g. a short summary). */
export async function generateText(opts: AiCallOptions): Promise<AiCallResult<string>> {
  try {
    const { value: r, model } = await withRetry(opts, (m) => callOnce(opts, m));
    return { data: r.text, model, inputTokens: r.inputTokens, outputTokens: r.outputTokens, latencyMs: r.latencyMs };
  } catch (err) {
    throw toAppError(err);
  }
}

/** Structured answer: Gemini must reply in the shape of `schema`, and we check it. */
export async function generateJson<S extends z.ZodType>(
  opts: AiCallOptions & { schema: S },
): Promise<AiCallResult<z.output<S>>> {
  const jsonSchema = geminiSchema(z.toJSONSchema(opts.schema));
  let spent = { inputTokens: 0, outputTokens: 0 };

  const attempt = async (model: string) => {
    const r = await callOnce(opts, model, { schema: jsonSchema });
    spent = { inputTokens: spent.inputTokens + r.inputTokens, outputTokens: spent.outputTokens + r.outputTokens };
    let parsed: unknown;
    try {
      parsed = JSON.parse(r.text);
    } catch {
      throw r.fail(new AiUnavailableError("AI gave a broken answer. Please try again."));
    }
    const checked = opts.schema.safeParse(parsed);
    if (!checked.success) {
      console.warn("⚠️ [AI] Answer didn't match the schema:", checked.error.issues.slice(0, 3));
      throw r.fail(new AiUnavailableError("AI gave an unexpected answer. Please try again."));
    }
    return { data: checked.data, latencyMs: r.latencyMs };
  };

  try {
    let result;
    let model = opts.model;
    try {
      result = await attempt(model);
    } catch (err) {
      // Bad JSON or a temporary error: one more try.
      const retry = err instanceof AiCallFailed ? err.cause instanceof AiUnavailableError : isRetryable(err);
      if (!retry) throw err;
      model = retryModel(opts, err);
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
      result = await attempt(model);
    }
    return { data: result.data, model, ...spent, latencyMs: result.latencyMs };
  } catch (err) {
    const appErr = toAppError(err);
    // Keep the total tokens of all attempts for the usage log.
    if (appErr instanceof AiCallFailed) throw new AiCallFailed(appErr.cause, spent.inputTokens, spent.outputTokens);
    throw appErr;
  }
}

// ─── Streaming ───────────────────────────────────────────────────────────────
// The answer arrives in pieces, so the user sees text within a second or two
// instead of waiting for the whole thing.

export type StreamOptions = AiCallOptions & {
  /** A full conversation instead of `prompt` (earlier turns first). */
  contents?: Content[];
  /** Stops the call when the user closes the page. */
  signal?: AbortSignal;
};

async function streamOnce(opts: StreamOptions, model: string, onText: (piece: string) => void, json?: { schema: unknown }) {
  const started = Date.now();
  const isGemini3 = model.startsWith("gemini-3");

  let text = "";
  let inputTokens = 0;
  let outputTokens = 0;
  let finish: string | undefined;
  let blocked = false;
  // The SDK timeout only covers connecting; this one covers the whole answer,
  // so a stream that stalls can't hold the request (and credits) forever.
  const timeout = AbortSignal.timeout(STREAM_TIMEOUT_MS);
  const signal = opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout;
  try {
    const stream = await getClient().models.generateContentStream({
      model,
      contents: opts.contents ?? opts.prompt,
      config: {
        systemInstruction: opts.system,
        maxOutputTokens: opts.maxOutputTokens ?? 2048,
        temperature: opts.temperature,
        ...(isGemini3 ? { thinkingConfig: { thinkingLevel: THINKING_LEVEL[opts.thinking ?? "low"] } } : {}),
        ...(json ? { responseMimeType: "application/json", responseJsonSchema: json.schema } : {}),
        abortSignal: signal,
        httpOptions: { timeout: STREAM_TIMEOUT_MS },
      },
    });
    for await (const chunk of stream) {
      const usage = chunk.usageMetadata;
      if (usage) {
        inputTokens = usage.promptTokenCount ?? inputTokens;
        outputTokens = (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0) || outputTokens;
      }
      if (chunk.promptFeedback?.blockReason) blocked = true;
      finish = chunk.candidates?.[0]?.finishReason ?? finish;
      const piece = chunk.text;
      if (piece) {
        text += piece;
        onText(piece);
      }
    }
  } catch (err) {
    // Closing the page mid-answer still used the model, so it isn't free
    // (otherwise "read, then cancel" would get answers for nothing).
    if (opts.signal?.aborted) throw new AiCallFailed(new AiUnavailableError("Stopped."), inputTokens, outputTokens, true);
    // Too slow: the user isn't charged.
    if (timeout.aborted) throw new AiCallFailed(new AiUnavailableError("AI took too long. Please try again."), inputTokens, outputTokens);
    throw err;
  }
  const fail = (err: Error) => new AiCallFailed(err, inputTokens, outputTokens);
  if (blocked || (finish && BLOCKED.has(finish))) throw fail(new BadRequestError("AI couldn't help with that. Try rewording it."));
  // A chat answer cut short is still useful; broken JSON is not.
  if (finish === FinishReason.MAX_TOKENS && (json || !text.trim())) {
    throw fail(new BadRequestError("That's too much for one go. Try asking for less."));
  }
  if (!text.trim()) throw fail(new AiUnavailableError("AI gave an empty answer. Please try again."));
  return { text, inputTokens, outputTokens, latencyMs: Date.now() - started, fail };
}

/** Runs a stream, retrying once (on the fallback if busy) only if nothing was written yet. */
async function streamWithRetry<T>(opts: StreamOptions, run: (model: string) => Promise<T>, wrote: () => boolean) {
  try {
    return { value: await run(opts.model), model: opts.model };
  } catch (err) {
    if (opts.signal?.aborted || wrote() || !isRetryable(err)) throw err;
    const model = retryModel(opts, err);
    await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    return { value: await run(model), model };
  }
}

/** Plain-text answer, sent piece by piece to `onText`. */
export async function streamText(opts: StreamOptions & { onText: (piece: string) => void }): Promise<AiCallResult<string>> {
  let wrote = false;
  const onText = (piece: string) => {
    wrote = true;
    opts.onText(piece);
  };
  try {
    const { value: r, model } = await streamWithRetry(opts, (m) => streamOnce(opts, m, onText), () => wrote);
    return { data: r.text, model, inputTokens: r.inputTokens, outputTokens: r.outputTokens, latencyMs: r.latencyMs };
  } catch (err) {
    throw toAppError(err);
  }
}

/**
 * Structured answer that reports progress: `onProgress` gets the JSON written
 * so far (not valid until the end). The final answer is checked with zod.
 * A broken answer gets one more try; `onProgress("")` tells the caller to reset.
 */
export async function streamJson<S extends z.ZodType>(
  opts: StreamOptions & { schema: S; onProgress: (soFar: string) => void },
): Promise<AiCallResult<z.output<S>>> {
  const jsonSchema = geminiSchema(z.toJSONSchema(opts.schema));
  let spent = { inputTokens: 0, outputTokens: 0 };

  const attempt = async (model: string) => {
    let soFar = "";
    opts.onProgress("");
    const r = await streamOnce(opts, model, (piece) => opts.onProgress((soFar += piece)), { schema: jsonSchema });
    spent = { inputTokens: spent.inputTokens + r.inputTokens, outputTokens: spent.outputTokens + r.outputTokens };
    let parsed: unknown;
    try {
      parsed = JSON.parse(r.text);
    } catch {
      throw r.fail(new AiUnavailableError("AI gave a broken answer. Please try again."));
    }
    const checked = opts.schema.safeParse(parsed);
    if (!checked.success) {
      console.warn("⚠️ [AI] Answer didn't match the schema:", checked.error.issues.slice(0, 3));
      throw r.fail(new AiUnavailableError("AI gave an unexpected answer. Please try again."));
    }
    return { data: checked.data, latencyMs: r.latencyMs };
  };

  try {
    let model = opts.model;
    let result;
    try {
      result = await attempt(model);
    } catch (err) {
      const retry = err instanceof AiCallFailed ? err.cause instanceof AiUnavailableError : isRetryable(err);
      if (opts.signal?.aborted || !retry) throw err;
      model = retryModel(opts, err);
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
      result = await attempt(model);
    }
    return { data: result.data, model, ...spent, latencyMs: result.latencyMs };
  } catch (err) {
    const appErr = toAppError(err);
    if (appErr instanceof AiCallFailed) {
      throw new AiCallFailed(appErr.cause, spent.inputTokens + appErr.inputTokens, spent.outputTokens + appErr.outputTokens, appErr.charge);
    }
    throw appErr;
  }
}
