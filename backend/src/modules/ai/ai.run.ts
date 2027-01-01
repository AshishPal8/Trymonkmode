// Every AI feature runs through `runAiFeature`. It checks the feature is on,
// reserves credits, makes the call, and logs tokens and cost, so feature
// code only has to build its prompt.

import { AiUnavailableError } from "../../utils/errors.js";
import { AI_FEATURES, getAiConfig, type AiConfig, type AiFeature } from "./ai.config.js";
import { finishUsage, getCreditBalance, reserveCredits, type CreditBalance } from "./ai.credits.js";
import { AiCallFailed, isAiConfigured, type AiCallResult } from "./provider/gemini.js";

export type AiUser = { userId: number; planTier: string };

export type AiFeatureResult<T> = { data: T; model: string; creditsUsed: number; credits: CreditBalance };

/** Throws if AI (or this one feature) is switched off. */
export function assertFeatureOn(config: AiConfig, feature: AiFeature) {
  if (!isAiConfigured()) throw new AiUnavailableError("AI isn't set up yet.");
  if (!config.enabled) throw new AiUnavailableError("AI features are switched off for a little while.");
  if (config.disabledFeatures.includes(feature)) {
    throw new AiUnavailableError(`${AI_FEATURES[feature].label} is switched off for a little while.`);
  }
}

export async function runAiFeature<T>(
  user: AiUser,
  feature: AiFeature,
  call: (ctx: { model: string; fallbackModel: string; config: AiConfig }) => Promise<AiCallResult<T>>,
): Promise<AiFeatureResult<T>> {
  const config = await getAiConfig();
  assertFeatureOn(config, feature);

  const model = config.models[AI_FEATURES[feature].model];
  const credits = config.costs[feature];
  const usageId = await reserveCredits({ ...user, feature, model, credits, config });
  const started = Date.now();

  try {
    const result = await call({ model, fallbackModel: config.models.fallback, config });
    await finishUsage(usageId, config, {
      ok: true,
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      latencyMs: result.latencyMs,
    });
    return { data: result.data, model: result.model, creditsUsed: credits, credits: await getCreditBalance(user.userId, user.planTier) };
  } catch (err) {
    const failed = err instanceof AiCallFailed ? err : null;
    const cause = failed?.cause ?? (err as Error);
    if (failed?.charge) {
      // Stopped by the user: the call happened, so the credits stay used.
      await finishUsage(usageId, config, {
        ok: true,
        inputTokens: failed.inputTokens,
        outputTokens: failed.outputTokens,
        latencyMs: Date.now() - started,
        error: "stopped by user",
      }).catch(() => {});
      throw cause;
    }
    await finishUsage(usageId, config, {
      ok: false,
      inputTokens: failed?.inputTokens ?? 0,
      outputTokens: failed?.outputTokens ?? 0,
      latencyMs: Date.now() - started,
      error: cause?.message,
    }).catch(() => {});
    throw cause;
  }
}
