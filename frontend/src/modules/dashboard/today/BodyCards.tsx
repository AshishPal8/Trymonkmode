"use client";

import React, { useState } from "react";
import { Droplet, Footprints, Moon } from "lucide-react";
import { Bar, GoalPicker, StepButton, TodayCard } from "./TodayCard";
import { WaterGlass } from "./WaterGlass";
import { Art } from "./Art";

/** One big glass, split into the day's goal. Tap it (or +) for each glass you drink. */
export function WaterCard({ glasses, goal, onChange, onGoal }: { glasses: number; goal: number; onChange: (n: number | ((current: number) => number)) => void; onGoal: (n: number) => void }) {
  const done = glasses >= goal;
  const left = goal - glasses;
  return (
    <TodayCard
      icon={<Droplet className="w-4 h-4" />}
      title="Water"
      action={<GoalPicker label="Daily water goal" value={goal} onChange={onGoal} options={[4, 6, 8, 10, 12].map((n) => ({ value: n, label: `${n} glasses` }))} />}
    >
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => onChange((n) => Math.min(n + 1, 30))}
          aria-label={`Add a glass of water. ${glasses} of ${goal} so far`}
          className="w-28 h-40 shrink-0 -my-1 cursor-pointer active:scale-95 transition-transform"
        >
          <WaterGlass filled={glasses} goal={goal} />
        </button>
        <div className="min-w-0 flex-1 space-y-2.5">
          <p className="text-3xl font-bold text-card-foreground leading-none">
            {glasses}
            <span className="text-base font-semibold text-muted-foreground"> / {goal}</span>
          </p>
          <p className="text-xs text-muted-foreground">
            {done ? (glasses > goal ? `Goal done, +${glasses - goal} extra 💧` : "Goal done. Nice 💧") : `${left} more to go`}
          </p>
          <div className="flex gap-2">
            <StepButton label="−" onClick={() => onChange((n) => n - 1)} />
            <StepButton label="+ Glass" onClick={() => onChange((n) => Math.min(n + 1, 30))} />
          </div>
        </div>
      </div>
    </TodayCard>
  );
}

export function StepsCard({ steps, goal, onChange, onGoal }: { steps: number; goal: number; onChange: (n: number | ((current: number) => number)) => void; onGoal: (n: number) => void }) {
  const pct = Math.round((steps / goal) * 100);
  const done = steps >= goal;
  // Bump the key on every change so the shoe does a little hop.
  const [hops, setHops] = useState(0);
  const add = (delta: number) => {
    onChange((n) => n + delta);
    if (delta > 0) setHops((h) => h + 1);
  };
  return (
    <TodayCard
      icon={<Footprints className="w-4 h-4" />}
      title="Steps"
      art={
        <div key={hops} className={`w-full h-full ${hops ? "animate-hop" : ""}`}>
          <Art name={done ? "steps-done" : "steps-shoe"} size={192} className="w-full h-full opacity-95" />
        </div>
      }
      action={<GoalPicker label="Daily steps goal" value={goal} onChange={onGoal} options={[5000, 8000, 10000, 12000, 15000].map((n) => ({ value: n, label: `${n / 1000}k` }))} />}
    >
      <div className="max-w-[52%] space-y-1 pt-1">
        <div className="space-y-1">
          <p className="text-3xl font-bold text-card-foreground leading-none tabular-nums">{steps.toLocaleString("en-IN")}</p>
          <p className="text-xs text-muted-foreground">
            {done ? "Goal done. Great walk!" : `${(goal - steps).toLocaleString("en-IN")} to go · ${pct}%`}
          </p>
        </div>
        <div className="pt-2">
          <Bar value={pct} />
        </div>
      </div>
      <div className="flex flex-wrap gap-2 mt-auto">
        <StepButton label="+ 1,000" onClick={() => add(1000)} />
        <StepButton label="+ 250" onClick={() => add(250)} />
        <StepButton label="− 1,000" onClick={() => add(-1000)} />
      </div>
    </TodayCard>
  );
}

const hm = (mins: number) => `${Math.floor(mins / 60)}h${mins % 60 ? ` ${mins % 60}m` : ""}`;

/** Last night's sleep: pick the hours, fine-tune by 30 minutes. */
export function SleepCard({ minutes, goal, onChange, onGoal }: { minutes: number; goal: number; onChange: (n: number | ((current: number) => number)) => void; onGoal: (n: number) => void }) {
  const goalHours = Math.round(goal / 60);
  // More than an hour short of the goal: the tired moon with its coffee.
  const short = minutes > 0 && minutes < goal - 60;
  return (
    <TodayCard
      icon={<Moon className="w-4 h-4" />}
      title="Sleep"
      art={
        <div className="relative w-full h-full">
          <Art name={short ? "sleep-tired" : "sleep-moon"} size={192} className="w-full h-full opacity-95 animate-float-soft" />
          {!short && (
            <span className="absolute top-6 left-10 text-indigo-400 dark:text-indigo-300 font-bold">
              {["z", "z", "Z"].map((z, i) => (
                <span key={i} className="absolute animate-zzz text-sm" style={{ animationDelay: `${i}s`, left: `${i * 6}px` }}>
                  {z}
                </span>
              ))}
            </span>
          )}
        </div>
      }
      action={<GoalPicker label="Sleep goal" value={goal} onChange={onGoal} options={[6, 7, 8, 9].map((h) => ({ value: h * 60, label: `${h}h goal` }))} />}
    >
      <div className="max-w-[52%] space-y-1 pt-1">
        <div className="space-y-1">
          <p className="text-3xl font-bold text-card-foreground leading-none">{minutes ? hm(minutes) : "–"}</p>
          <p className="text-xs text-muted-foreground">
            {!minutes ? "How long did you sleep?" : short ? `Short night. Goal ${hm(goal)}` : minutes >= goal ? "Well rested 🌙" : `Almost there · goal ${hm(goal)}`}
          </p>
        </div>
      </div>
      <div className="flex gap-1" role="group" aria-label="Hours slept">
        {[goalHours - 2, goalHours - 1, goalHours, goalHours + 1, goalHours + 2].map((h) => (
          <button
            key={h}
            type="button"
            onClick={() => onChange(h * 60)}
            className={`flex-1 h-8 rounded-lg text-xs font-semibold transition cursor-pointer ${
              Math.floor(minutes / 60) === h ? "bg-primary text-primary-foreground" : "bg-muted/80 backdrop-blur-sm text-muted-foreground hover:text-foreground"
            }`}
          >
            {h}h
          </button>
        ))}
      </div>
      <div className="flex gap-2 mt-auto">
        <StepButton label="− 30m" onClick={() => onChange((n) => n - 30)} />
        <StepButton label="+ 30m" onClick={() => onChange((n) => n + 30)} />
      </div>
    </TodayCard>
  );
}
