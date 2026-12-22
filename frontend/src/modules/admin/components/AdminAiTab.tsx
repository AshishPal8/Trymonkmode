"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, Coins, IndianRupee, Search, Send, Settings2, Sparkles, Users, Zap } from "lucide-react";
import type { AiConfig, AiFeatureKey, AiStats, AiUserDetail, AiUserUsage } from "@/lib/types";
import { aiApi, apiErrorMessage } from "@/lib/api";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Switch } from "@/components/ui/switch";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { AdminMetricCard } from "./AdminMetricCard";

type View = "overview" | "users" | "settings";

const label = "block text-xs font-semibold text-muted-foreground mb-1.5";
const th = "text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-3 py-2";
const td = "px-3 py-2 text-xs text-foreground tabular-nums";

const thisMonth = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" }).slice(0, 7);
const n = (v: number) => v.toLocaleString("en-IN");
const inr = (v: number) => `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const usd = (micro: number) => `$${(micro / 1e6).toFixed(micro < 1e6 ? 4 : 2)}`;
const tokens = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}k` : String(v));

const FEATURE_LABELS: Record<AiFeatureKey, string> = {
  task_breakdown: "Task breakdown",
  daily_planner: "Daily planner",
  goal_roadmap: "Goal roadmap",
  weekly_report: "Weekly report",
  daily_briefing: "Daily briefing",
  habit_coach: "Habit coach",
  habit_chat: "Ask the habit coach",
  journal_companion: "Journal companion",
  finance_summary: "Finance summary",
  finance_chat: "Ask about money",
  task_reschedule: "Smart reschedule",
  matrix_sort: "Matrix sort",
  note_assist: "Note assist",
  resource_summary: "Resource summary",
  resources_organize: "Organize resources",
  resources_chat: "Ask your resources",
  admin_test: "Admin test",
};

/** Admins: AI usage and cost, per-user usage, and AI settings. */
export function AdminAiTab() {
  const [view, setView] = useState<View>("overview");
  const [month, setMonth] = useState(thisMonth);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SegmentedTabs
          value={view}
          onChange={setView}
          size="sm"
          options={[
            { value: "overview", label: "Usage & cost", icon: <Activity className="w-3.5 h-3.5" /> },
            { value: "users", label: "Per user", icon: <Users className="w-3.5 h-3.5" /> },
            { value: "settings", label: "Settings", icon: <Settings2 className="w-3.5 h-3.5" /> },
          ]}
        />
        {view !== "settings" && (
          <Input
            type="month"
            value={month}
            max={thisMonth()}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            className="w-full sm:w-44"
            aria-label="Month"
          />
        )}
      </div>

      {view === "overview" && <AiOverview month={month} />}
      {view === "users" && <AiUsers month={month} />}
      {view === "settings" && <AiSettings />}
    </div>
  );
}

// ─── Usage & cost ────────────────────────────────────────────────────────────

function AiOverview({ month }: { month: string }) {
  const [loaded, setLoaded] = useState<AiStats | null>(null);
  // Only show stats for the month picked (no flash of the previous month).
  const stats = loaded?.month === month ? loaded : null;

  useEffect(() => {
    aiApi.admin
      .stats(month)
      .then((res) => setLoaded(res.data.data))
      .catch((err) => toast.error(apiErrorMessage(err, "Couldn't load AI usage.")));
  }, [month]);

  if (!stats) return <p className="text-xs text-muted-foreground py-6 text-center">Loading…</p>;
  const { totals } = stats;
  const usedPct = stats.creditsIssued ? Math.round((totals.credits / stats.creditsIssued) * 100) : 0;

  return (
    <div className="space-y-4">
      {(!stats.configured || !stats.enabled) && (
        <p className="text-xs rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 px-3 py-2">
          {!stats.configured
            ? "GEMINI_API_KEY is not set on the server, so AI features are off."
            : "AI is switched off in Settings. Users see “AI is switched off for a little while”."}
        </p>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <AdminMetricCard title="AI calls" value={`${n(totals.calls)}${totals.failed ? ` · ${totals.failed} failed` : ""}`} icon={Zap} />
        <AdminMetricCard title="Credits used" value={n(totals.credits)} icon={Coins} iconColor="text-amber-500" />
        <AdminMetricCard title="Est. cost" value={inr(totals.costInr)} icon={IndianRupee} iconColor="text-emerald-500" />
        <AdminMetricCard title="Users using AI" value={n(totals.users)} icon={Users} />
      </div>

      <div className="p-4 rounded-2xl border border-border bg-card space-y-1.5 text-xs text-muted-foreground">
        <p>
          <span className="font-semibold text-foreground">{n(stats.paidUsers)} paid users</span> got{" "}
          <span className="font-semibold text-foreground">{n(stats.creditsIssued)} credits</span> this month;{" "}
          {n(totals.credits)} used ({usedPct}%, includes Free trial use).
        </p>
        <p>
          Tokens: {tokens(totals.inputTokens)} in · {tokens(totals.outputTokens)} out · {usd(totals.costMicroUsd)} · average reply{" "}
          {(totals.avgLatencyMs / 1000).toFixed(1)}s
        </p>
        {stats.paidUsers > 0 && (
          <p>
            Cost per paid user: <span className="font-semibold text-foreground">{inr(totals.costInr / stats.paidUsers)}</span>{" "}
            this month (Pro is ₹199).
          </p>
        )}
        <p className="text-[11px]">Cost is an estimate from the prices in Settings. Check the real bill in Google AI Studio.</p>
      </div>

      <UsageTable
        title="By feature"
        rows={stats.byFeature.map((f) => ({ key: f.feature, name: f.label, ...f, extra: `${(f.avgLatencyMs / 1000).toFixed(1)}s` }))}
        extraLabel="Avg time"
      />
      <UsageTable title="By model" rows={stats.byModel.map((m) => ({ key: m.model, name: m.model, ...m }))} />
      <UsageTable title="By day" rows={[...stats.byDay].reverse().map((d) => ({ key: d.day, name: d.day, ...d }))} />
    </div>
  );
}

type UsageRow = {
  key: string;
  name: string;
  calls: number;
  failed: number;
  credits: number;
  inputTokens: number;
  outputTokens: number;
  costInr: number;
  extra?: string;
};

function UsageTable({ title, rows, extraLabel }: { title: string; rows: UsageRow[]; extraLabel?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      <p className="px-3 pt-3 pb-1 text-xs font-bold text-foreground">{title}</p>
      {rows.length === 0 ? (
        <p className="px-3 pb-3 text-xs text-muted-foreground">No AI calls this month.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px]">
            <thead>
              <tr>
                <th className={th}>{title.replace("By ", "")}</th>
                <th className={th}>Calls</th>
                <th className={th}>Failed</th>
                <th className={th}>Credits</th>
                <th className={th}>Tokens in / out</th>
                <th className={th}>Cost</th>
                {extraLabel && <th className={th}>{extraLabel}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.key}>
                  <td className={`${td} font-medium`}>{r.name}</td>
                  <td className={td}>{n(r.calls)}</td>
                  <td className={`${td} ${r.failed ? "text-rose-500" : "text-muted-foreground"}`}>{n(r.failed)}</td>
                  <td className={td}>{n(r.credits)}</td>
                  <td className={td}>
                    {tokens(r.inputTokens)} / {tokens(r.outputTokens)}
                  </td>
                  <td className={td}>{inr(r.costInr)}</td>
                  {extraLabel && <td className={td}>{r.extra}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── Per user ────────────────────────────────────────────────────────────────

function AiUsers({ month }: { month: string }) {
  const [rows, setRows] = useState<AiUserUsage[] | null>(null);
  const [q, setQ] = useState("");
  const [openUserId, setOpenUserId] = useState<number | null>(null);

  const load = useCallback(
    (search: string) => {
      aiApi.admin
        .users({ month, q: search || undefined, limit: 100 })
        .then((res) => setRows(res.data.data.users))
        .catch((err) => toast.error(apiErrorMessage(err, "Couldn't load users.")));
    },
    [month],
  );

  useEffect(() => {
    const t = setTimeout(() => load(q), q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or email" className="pl-8" />
      </div>
      <p className="text-[11px] text-muted-foreground">Users who used AI this month, most credits first. Click a user to see their balance or give credits.</p>

      <div className="rounded-2xl border border-border bg-card overflow-x-auto">
        {rows === null ? (
          <p className="p-4 text-xs text-muted-foreground text-center">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="p-4 text-xs text-muted-foreground text-center">No AI use this month{q ? " for that search" : ""}.</p>
        ) : (
          <table className="w-full min-w-[620px]">
            <thead>
              <tr>
                <th className={th}>User</th>
                <th className={th}>Plan</th>
                <th className={th}>Calls</th>
                <th className={th}>Credits</th>
                <th className={th}>Cost</th>
                <th className={th}>Last used</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((u) => (
                <tr key={u.userId} onClick={() => setOpenUserId(u.userId)} className="cursor-pointer hover:bg-muted/40">
                  <td className={td}>
                    <p className="font-medium">{u.name || "—"}</p>
                    <p className="text-[11px] text-muted-foreground">{u.email}</p>
                  </td>
                  <td className={`${td} capitalize`}>{u.planTier}</td>
                  <td className={td}>
                    {n(u.calls)}
                    {u.failed > 0 && <span className="text-rose-500"> · {u.failed} failed</span>}
                  </td>
                  <td className={td}>{n(u.credits)}</td>
                  <td className={td}>{inr(u.costInr)}</td>
                  <td className={`${td} text-muted-foreground`}>{new Date(u.lastUsedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {openUserId !== null && (
        <AiUserModal userId={openUserId} onClose={() => setOpenUserId(null)} onChanged={() => load(q)} />
      )}
    </div>
  );
}

function AiUserModal({ userId, onClose, onChanged }: { userId: number; onClose: () => void; onChanged: () => void }) {
  const [detail, setDetail] = useState<AiUserDetail | null>(null);
  const [credits, setCredits] = useState("20");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    aiApi.admin
      .user(userId)
      .then((res) => setDetail(res.data.data))
      .catch((err) => toast.error(apiErrorMessage(err, "Couldn't load the user.")));
  }, [userId]);

  const grant = async () => {
    const amount = Number(credits);
    if (!Number.isInteger(amount) || amount === 0) return toast.error("Enter a whole number (negative takes credits back).");
    setSaving(true);
    try {
      const res = await aiApi.admin.grant({ userId, credits: amount, reason: reason.trim() });
      setDetail(res.data.data);
      setReason("");
      toast.success(amount > 0 ? `Gave ${amount} credits.` : `Took back ${-amount} credits.`);
      onChanged();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't update credits."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={detail ? detail.user.name || detail.user.email : "User"} icon={<Sparkles className="w-4 h-4" />} maxWidth="lg">
      {!detail ? (
        <p className="text-xs text-muted-foreground py-6 text-center">Loading…</p>
      ) : (
        <div className="space-y-4">
          <div className="p-3 rounded-xl border border-border bg-muted/30 text-xs space-y-1">
            <p className="text-muted-foreground">{detail.user.email} · <span className="capitalize">{detail.user.planTier}</span></p>
            <p className="text-sm font-semibold text-foreground">
              {detail.balance.remaining} / {detail.balance.allowance} credits left
            </p>
            <p className="text-muted-foreground">
              {detail.balance.isTrial ? "Free trial (one time)." : detail.balance.resetsAt ? `Resets ${new Date(detail.balance.resetsAt).toLocaleDateString("en-IN", { dateStyle: "medium" })}.` : ""}
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-foreground">Give credits (this period)</p>
            <div className="flex gap-2">
              <Input type="number" value={credits} onChange={(e) => setCredits(e.target.value)} className="w-24" aria-label="Credits" />
              <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional)" maxLength={200} />
              <Button onClick={grant} disabled={saving} className="shrink-0">
                Save
              </Button>
            </div>
            {detail.grants.length > 0 && (
              <ul className="text-[11px] text-muted-foreground space-y-0.5">
                {detail.grants.map((g) => (
                  <li key={g.id}>
                    {g.credits > 0 ? "+" : ""}
                    {g.credits} · {new Date(g.createdAt).toLocaleDateString("en-IN", { dateStyle: "medium" })}
                    {g.reason && ` · ${g.reason}`}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <p className="text-xs font-bold text-foreground mb-1.5">Recent AI calls</p>
            {detail.recent.length === 0 ? (
              <p className="text-xs text-muted-foreground">None yet.</p>
            ) : (
              <ul className="divide-y divide-border text-xs max-h-64 overflow-y-auto">
                {detail.recent.map((r) => (
                  <li key={r.id} className="py-1.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-foreground">
                        {FEATURE_LABELS[r.feature] ?? r.feature}
                        <span className={`ml-1.5 text-[10px] font-bold uppercase ${r.status === "success" ? "text-emerald-500" : r.status === "failed" ? "text-rose-500" : "text-amber-500"}`}>
                          {r.status}
                        </span>
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {r.model} · {tokens(r.inputTokens)}/{tokens(r.outputTokens)} tokens · {(r.latencyMs / 1000).toFixed(1)}s
                        {r.error && ` · ${r.error}`}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="tabular-nums text-foreground">{r.credits} cr</p>
                      <p className="text-[11px] text-muted-foreground">{new Date(r.createdAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

// ─── Settings ────────────────────────────────────────────────────────────────

function AiSettings() {
  const [saved, setSaved] = useState<AiConfig | null>(null);
  const [draft, setDraft] = useState<AiConfig | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    aiApi.admin
      .config()
      .then((res) => {
        setSaved(res.data.data);
        setDraft(res.data.data);
      })
      .catch((err) => toast.error(apiErrorMessage(err, "Couldn't load AI settings.")));
  }, []);

  if (!draft || !saved) return <p className="text-xs text-muted-foreground py-6 text-center">Loading…</p>;
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const patch = (p: Partial<AiConfig>) => setDraft({ ...draft, ...p });
  const num = (v: string) => (v === "" ? 0 : Number(v));

  const save = async () => {
    setSaving(true);
    try {
      const res = await aiApi.admin.updateConfig(draft);
      setSaved(res.data.data);
      setDraft(res.data.data);
      toast.success("AI settings saved. Live within 30 seconds.");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't save. Check the values."));
    } finally {
      setSaving(false);
    }
  };

  const features = (Object.keys(FEATURE_LABELS) as AiFeatureKey[]).filter((k) => k !== "admin_test");

  return (
    <div className="space-y-4">
      <Section title="Master switch">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">Off = every AI feature stops at once, without calling Gemini. The rest of the app keeps working.</p>
          <Switch checked={draft.enabled} onChange={(v) => patch({ enabled: v })} label="AI enabled" />
        </div>
      </Section>

      <Section title="Models">
        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className={label}>Fast (small jobs)</label>
            <Input value={draft.models.fast} onChange={(e) => patch({ models: { ...draft.models, fast: e.target.value.trim() } })} />
          </div>
          <div>
            <label className={label}>Smart (planning, reports)</label>
            <Input value={draft.models.smart} onChange={(e) => patch({ models: { ...draft.models, smart: e.target.value.trim() } })} />
          </div>
          <div>
            <label className={label}>Fallback (when busy)</label>
            <Input value={draft.models.fallback} onChange={(e) => patch({ models: { ...draft.models, fallback: e.target.value.trim() } })} />
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground">Model ids from ai.google.dev/gemini-api/docs/models. If a model is overloaded, the request is retried once on the fallback. Use “Test AI” below after changing.</p>
      </Section>

      <Section title="Credits per plan">
        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className={label}>Free trial (one time)</label>
            <Input type="number" min={0} value={draft.credits.freeTrial} onChange={(e) => patch({ credits: { ...draft.credits, freeTrial: num(e.target.value) } })} />
          </div>
          <div>
            <label className={label}>Pro (every month)</label>
            <Input type="number" min={0} value={draft.credits.proMonthly} onChange={(e) => patch({ credits: { ...draft.credits, proMonthly: num(e.target.value) } })} />
          </div>
          <div>
            <label className={label}>Max text length (chars)</label>
            <Input type="number" min={200} value={draft.maxInputChars} onChange={(e) => patch({ maxInputChars: num(e.target.value) })} />
          </div>
        </div>
      </Section>

      <Section title="Features">
        <ul className="divide-y divide-border">
          {features.map((key) => {
            const on = !draft.disabledFeatures.includes(key);
            return (
              <li key={key} className="flex items-center justify-between gap-3 py-2">
                <p className="text-sm text-foreground flex-1">{FEATURE_LABELS[key]}</p>
                <div className="flex items-center gap-1.5">
                  <Input
                    type="number"
                    min={0}
                    value={draft.costs[key]}
                    onChange={(e) => patch({ costs: { ...draft.costs, [key]: num(e.target.value) } })}
                    className="w-20"
                    aria-label={`${FEATURE_LABELS[key]} credits`}
                  />
                  <span className="text-[11px] text-muted-foreground w-12">credits</span>
                </div>
                <Switch
                  checked={on}
                  onChange={(v) =>
                    patch({ disabledFeatures: v ? draft.disabledFeatures.filter((f) => f !== key) : [...draft.disabledFeatures, key] })
                  }
                  label={`${FEATURE_LABELS[key]} on`}
                />
              </li>
            );
          })}
        </ul>
      </Section>

      <Section title="Prices (for cost estimates)">
        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className={label}>$ per 1M input tokens</label>
            <Input type="number" step="0.01" min={0} value={draft.pricing.usdPerMillionInput} onChange={(e) => patch({ pricing: { ...draft.pricing, usdPerMillionInput: num(e.target.value) } })} />
          </div>
          <div>
            <label className={label}>$ per 1M output tokens</label>
            <Input type="number" step="0.01" min={0} value={draft.pricing.usdPerMillionOutput} onChange={(e) => patch({ pricing: { ...draft.pricing, usdPerMillionOutput: num(e.target.value) } })} />
          </div>
          <div>
            <label className={label}>₹ per $</label>
            <Input type="number" step="0.5" min={1} value={draft.pricing.inrPerUsd} onChange={(e) => patch({ pricing: { ...draft.pricing, inrPerUsd: num(e.target.value) } })} />
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground">Copy these from ai.google.dev/pricing for your “smart” model. Only used to estimate cost here.</p>
      </Section>

      <div className="flex justify-end gap-2 sticky bottom-0 py-2 bg-background/80 backdrop-blur">
        <Button variant="outline" disabled={!dirty || saving} onClick={() => setDraft(saved)}>
          Discard
        </Button>
        <Button disabled={!dirty || saving} onClick={save}>
          {saving ? "Saving…" : "Save settings"}
        </Button>
      </div>

      <AiTestBox />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="p-4 rounded-2xl border border-border bg-card space-y-3">
      <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{title}</p>
      {children}
    </div>
  );
}

function AiTestBox() {
  const [prompt, setPrompt] = useState("Say hello to the Try Monk Mode admin.");
  const [model, setModel] = useState<"fast" | "smart">("fast");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ reply: string; model: string; ms: number } | null>(null);

  const run = async () => {
    setBusy(true);
    setResult(null);
    const started = performance.now();
    try {
      const res = await aiApi.admin.test({ prompt, model });
      setResult({ ...res.data.data, ms: Math.round(performance.now() - started) });
    } catch (err) {
      toast.error(apiErrorMessage(err, "AI test failed."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Test AI">
      <p className="text-xs text-muted-foreground">Sends one real request to check the API key and model work. Costs no credits; shows up in usage as “Admin test”.</p>
      <div className="flex flex-col sm:flex-row gap-2">
        <Input value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={500} />
        <SegmentedTabs
          value={model}
          onChange={setModel}
          size="sm"
          options={[
            { value: "fast", label: "Fast" },
            { value: "smart", label: "Smart" },
          ]}
        />
        <Button onClick={run} disabled={busy || !prompt.trim()} className="shrink-0">
          <Send /> {busy ? "Asking…" : "Test"}
        </Button>
      </div>
      {result && (
        <div className="p-3 rounded-xl bg-muted/40 text-sm text-foreground space-y-1">
          <p className="whitespace-pre-wrap">{result.reply}</p>
          <p className="text-[11px] text-muted-foreground">
            {result.model} · {(result.ms / 1000).toFixed(1)}s
          </p>
        </div>
      )}
    </Section>
  );
}
