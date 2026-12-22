// Reads an AI answer as it is written (server-sent events over a POST).
// Errors look like axios errors, so `apiErrorMessage` works on them too.

import { aiApi, API_BASE_URL } from "./api";

type Handlers = Record<string, (data: unknown) => void>;

function streamError(status: number, message: string, code?: string) {
  return Object.assign(new Error(message), { response: { status, data: { message, code } } });
}

function headers(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json", Accept: "text/event-stream" };
  const token = localStorage.getItem("trymonk_access_token") || localStorage.getItem("aura_access_token");
  if (token && token !== "undefined") h.Authorization = `Bearer ${token}`;
  try {
    h["x-timezone"] = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {}
  return h;
}

/**
 * POSTs `body` to an AI stream endpoint and calls `on[event]` for each event
 * ("text", "progress", "done"...). Resolves when the stream ends; rejects on
 * an "error" event or a failed request. Pass `signal` to stop it.
 */
export async function postStream(path: string, body: unknown, on: Handlers, signal?: AbortSignal): Promise<void> {
  const send = () =>
    fetch(`${API_BASE_URL}${path}`, { method: "POST", headers: headers(), body: JSON.stringify(body), credentials: "include", signal });

  let res = await send();
  if (res.status === 401) {
    // Expired sign-in: any axios call refreshes it, then try once more.
    await aiApi.me().catch(() => {});
    res = await send();
  }
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    throw streamError(res.status, data?.message || "AI couldn't answer right now. Please try again.", data?.code);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let cut: number;
    while ((cut = buffer.indexOf("\n\n")) >= 0) {
      const block = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 2);
      let event = "message";
      let data = "";
      for (const line of block.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) data += line.slice(5).trim();
      }
      if (!data) continue; // keep-alive ping
      const parsed = JSON.parse(data);
      if (event === "error") throw streamError(400, parsed?.message || "AI couldn't finish. Please try again.", parsed?.code);
      on[event]?.(parsed);
    }
  }
}
