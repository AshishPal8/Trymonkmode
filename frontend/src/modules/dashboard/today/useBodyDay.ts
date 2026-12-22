"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { bodyApi, type BodyDay } from "@/lib/api";

type Amounts = Pick<BodyDay, "waterGlasses" | "steps" | "sleepMinutes">;
type Goals = BodyDay["goals"];

const EMPTY: BodyDay = {
  day: "",
  waterGlasses: 0,
  steps: 0,
  sleepMinutes: 0,
  goals: { waterGoalGlasses: 8, stepsGoal: 10000, sleepGoalMinutes: 480 },
};

/**
 * Today's water, steps and sleep. Taps update the screen at once; the
 * changes are sent together a moment after the last tap.
 */
export function useBodyDay(day: string) {
  const [data, setData] = useState<BodyDay>({ ...EMPTY, day });
  const pending = useRef<Partial<Amounts>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;
    bodyApi
      .getDay(day)
      .then((res) => !cancelled && setData(res.data.data))
      .catch(() => {}); // offline: start from zero
    return () => {
      cancelled = true;
    };
  }, [day]);

  const flush = useCallback(() => {
    const changes = pending.current;
    pending.current = {};
    if (Object.keys(changes).length) bodyApi.updateDay(day, changes).catch(() => {});
  }, [day]);

  // Send anything still waiting when the dashboard closes.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      flush();
    },
    [flush],
  );

  // Latest numbers, so quick taps in a row each build on the one before.
  const latest = useRef(data);
  useEffect(() => {
    latest.current = data;
  }, [data]);

  /** Set a total, or change it from the current one: set("steps", (n) => n + 250). */
  const set = useCallback(
    (field: keyof Amounts, value: number | ((current: number) => number)) => {
      const next = typeof value === "function" ? value(latest.current[field]) : value;
      const safe = Math.max(0, Math.round(next));
      latest.current = { ...latest.current, [field]: safe };
      setData(latest.current);
      pending.current[field] = safe;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, 500);
    },
    [flush],
  );

  const setGoal = useCallback((field: keyof Goals, value: number) => {
    setData((d) => ({ ...d, goals: { ...d.goals, [field]: value } }));
    bodyApi.updateGoals({ [field]: value }).catch(() => {});
  }, []);

  return { data, set, setGoal };
}
