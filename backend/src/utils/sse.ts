// Server-sent events: one long response the server writes to as it goes.
// The stream opens only when there is something to send, so errors found
// before that (no credits, bad input) still go out as normal JSON errors.

import type { Request, Response } from "express";
import { AppError } from "./errors.js";

export type Sse = {
  /** Sends one event. Opens the stream on first use. */
  send: (event: string, data: unknown) => void;
  /** Ends the stream, or reports `err` on it if it is open (else rethrows). */
  fail: (err: unknown) => void;
  end: () => void;
  /** Aborted when the user closes the page. */
  signal: AbortSignal;
  readonly open: boolean;
};

export function createSse(req: Request, res: Response): Sse {
  const abort = new AbortController();
  let open = false;
  let ping: ReturnType<typeof setInterval> | undefined;
  // The user left: stop the AI call. Node fires "close" on the response; Bun
  // doesn't, but both close the socket. (Not req "close": Node fires that as
  // soon as the body has been read.)
  const gone = () => {
    clearInterval(ping);
    if (!res.writableEnded && !abort.signal.aborted) abort.abort();
  };
  res.on("close", gone);
  req.socket?.once("close", gone);
  // Kept-alive sockets serve more requests: don't leave the listener behind.
  res.once("finish", () => req.socket?.off("close", gone));

  const start = () => {
    if (open) return;
    open = true;
    res.status(200).set({
      "Content-Type": "text/event-stream; charset=utf-8",
      // no-transform: proxies (and compression) must not buffer it.
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.flushHeaders();
    ping = setInterval(() => !res.writableEnded && res.write(": ping\n\n"), 15_000);
  };

  const send = (event: string, data: unknown) => {
    start();
    if (!res.writableEnded) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  const end = () => {
    clearInterval(ping);
    if (!res.writableEnded) res.end();
  };

  return {
    send,
    end,
    signal: abort.signal,
    get open() {
      return open;
    },
    fail(err) {
      if (!open) throw err;
      if (!abort.signal.aborted) {
        // Only our own errors carry a message safe to show; anything else is generic.
        const message = err instanceof AppError ? err.message : "Something went wrong. Please try again.";
        send("error", { message, code: err instanceof AppError ? err.code : undefined });
      }
      end();
    },
  };
}
