"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowUp, Lock, Sparkles, Square } from "lucide-react";
import { apiErrorMessage } from "@/lib/api";
import { postStream } from "@/lib/aiStream";
import type { AiCreditBalance } from "@/lib/types";
import { cn } from "@/lib/utils";
import { featureCost, useAiStore } from "@/stores/aiStore";
import { useBillingStore } from "@/stores/billingStore";

export type AskTopic = "habits" | "finance" | "resources";

const FEATURE: Record<AskTopic, string> = { habits: "habit_chat", finance: "finance_chat", resources: "resources_chat" };

type Message = { role: "user" | "ai"; text: string; failed?: boolean };

/** `**bold**` and `[#12]` tags inside one line, as React nodes (never HTML). */
function inline(text: string, renderRef?: (id: number) => React.ReactNode): React.ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[#\d+\])/g).map((part, i) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={i} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>;
    const ref = /^\[#(\d+)\]$/.exec(part);
    if (ref) return <React.Fragment key={i}>{renderRef ? renderRef(Number(ref[1])) : null}</React.Fragment>;
    return part;
  });
}

/** An AI answer: short paragraphs and "- " bullets. */
export function AiText({ text, renderRef }: { text: string; renderRef?: (id: number) => React.ReactNode }) {
  const lines = text.split("\n").map((l) => l.trimEnd()).filter((l, i, all) => l || (i > 0 && all[i - 1]));
  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed text-foreground/90">
      {lines.map((line, i) => {
        const bullet = /^\s*(?:[-*•]|\d+\.)\s+(.*)$/.exec(line);
        if (bullet)
          return (
            <div key={i} className="flex gap-2 pl-1">
              <span className="text-primary mt-[1px]">•</span>
              <span className="min-w-0">{inline(bullet[1], renderRef)}</span>
            </div>
          );
        return line ? <p key={i}>{inline(line, renderRef)}</p> : null;
      })}
    </div>
  );
}

interface AskAiProps {
  topic: AskTopic;
  placeholder: string;
  /** Tappable example questions. */
  suggestions?: string[];
  /** Turns a `[#id]` tag in the answer into something (e.g. a link). */
  renderRef?: (id: number) => React.ReactNode;
  className?: string;
}

/** A small chat box: the user asks, the answer streams in. */
export function AskAi({ topic, placeholder, suggestions = [], renderRef, className }: AskAiProps) {
  const { me, loadMe, setCredits } = useAiStore();
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const stop = useRef<AbortController | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadMe();
    return () => stop.current?.abort();
  }, [loadMe]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [messages]);

  const cost = featureCost(me, FEATURE[topic]);
  const credits = me?.credits;
  const notEnough = !!credits && !!cost && credits.remaining < cost.credits;
  const off = cost?.enabled === false;

  const ask = async (text: string) => {
    const q = text.trim();
    if (q.length < 2 || busy) return;
    const history = messages.filter((m) => !m.failed && m.text).map(({ role, text }) => ({ role, text }));
    setMessages((m) => [...m, { role: "user", text: q }, { role: "ai", text: "" }]);
    setQuestion("");
    setBusy(true);
    const controller = new AbortController();
    stop.current = controller;
    const patchLast = (fn: (m: Message) => Message) => setMessages((all) => all.map((m, i) => (i === all.length - 1 ? fn(m) : m)));
    try {
      await postStream(
        "/ai/ask",
        { topic, question: q, history },
        {
          text: (piece) => patchLast((m) => ({ ...m, text: m.text + String(piece) })),
          done: (data) => {
            const c = (data as { credits?: AiCreditBalance }).credits;
            if (c) setCredits(c);
          },
        },
        controller.signal,
      );
    } catch (err) {
      if (controller.signal.aborted) {
        patchLast((m) => (m.text ? m : { ...m, text: "Stopped.", failed: true }));
        // A stopped answer still uses its credits: show the new balance.
        loadMe(true);
      } else {
        patchLast((m) => ({ ...m, text: apiErrorMessage(err, (err as Error)?.message || "AI couldn't answer. Try again."), failed: true }));
      }
    } finally {
      setBusy(false);
      stop.current = null;
    }
  };

  return (
    <div className={cn("rounded-2xl border border-border bg-muted/20 p-3 space-y-2.5", className)}>
      <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
        <Sparkles className="w-3.5 h-3.5 text-primary" /> Ask AI
      </p>

      {messages.length > 0 && (
        <div className="space-y-2.5 max-h-[38vh] overflow-y-auto pr-1">
          {messages.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className="flex justify-end">
                <p className="max-w-[85%] px-3 py-1.5 rounded-2xl rounded-br-md bg-primary text-primary-foreground text-[13px] whitespace-pre-wrap break-words">{m.text}</p>
              </div>
            ) : (
              <div key={i} className={cn("pr-4", m.failed && "text-rose-500")}>
                {m.text ? (
                  m.failed ? <p className="text-[13px]">{m.text}</p> : <AiText text={m.text} renderRef={renderRef} />
                ) : (
                  <span className="inline-flex gap-1 py-1" aria-label="AI is writing">
                    {[0, 1, 2].map((d) => (
                      <span key={d} className="w-1.5 h-1.5 rounded-full bg-muted-foreground/60 animate-pulse" style={{ animationDelay: `${d * 150}ms` }} />
                    ))}
                  </span>
                )}
              </div>
            ),
          )}
          <div ref={bottom} />
        </div>
      )}

      {messages.length === 0 && suggestions.length > 0 && !notEnough && (
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => ask(s)}
              disabled={busy || off}
              className="px-2.5 py-1 rounded-full border border-border bg-card text-[11px] text-muted-foreground hover:text-foreground hover:border-primary/40 transition cursor-pointer disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {notEnough ? (
        <button
          type="button"
          onClick={() => credits?.isTrial && openUpgrade("You've used your free AI credits. Upgrade for 300 every month.")}
          disabled={!credits?.isTrial}
          className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-primary/10 text-primary text-xs font-semibold cursor-pointer disabled:cursor-default"
        >
          <Lock className="w-3.5 h-3.5" /> {credits?.isTrial ? "Upgrade to keep asking" : "Out of credits this month"}
        </button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
          className="flex items-end gap-2 rounded-xl border border-border bg-card px-3 py-1.5 focus-within:ring-2 focus-within:ring-primary/40"
        >
          <textarea
            rows={1}
            value={question}
            maxLength={1000}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                ask(question);
              }
            }}
            placeholder={off ? "Ask AI is switched off for a little while" : placeholder}
            disabled={off}
            aria-label={placeholder}
            className="flex-1 min-w-0 resize-none bg-transparent py-1 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none max-h-24 field-sizing-content"
          />
          {busy ? (
            <button type="button" onClick={() => stop.current?.abort()} aria-label="Stop (credits are still used)" title="Stop (credits are still used)" className="mb-0.5 p-1.5 rounded-lg bg-muted text-foreground cursor-pointer">
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={question.trim().length < 2 || off}
              aria-label="Ask"
              className="mb-0.5 p-1.5 rounded-lg bg-primary text-primary-foreground cursor-pointer disabled:opacity-40 disabled:cursor-default"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          )}
        </form>
      )}
      {cost && credits && !notEnough && (
        <p className="text-[10px] text-muted-foreground">
          {cost.credits} credits per question · {credits.remaining} left
        </p>
      )}
    </div>
  );
}
