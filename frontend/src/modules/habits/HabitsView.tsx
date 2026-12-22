'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '@/lib/store';
import { Check, Flame, LayoutGrid, List, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { cn, getTodayDateString } from '@/lib/utils';
import { HabitItem } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { ModuleContainer } from '@/components/layout/ModuleContainer';
import { MoreMenu } from '@/components/layout/MoreMenu';
import { PageHeading, ToolbarButton } from '@/components/layout/PageToolbar';
import { SegmentedTabs } from '@/components/ui/segmented-tabs';
import { Modal } from '@/components/ui/modal';
import { Input } from '@/components/ui/input';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { HabitCoachModal } from './HabitCoachModal';
import { EVERY_DAY, HABIT_COLORS, HabitColorPicker, HabitDaysPicker } from './HabitFields';
import { CheckCircle } from '@/components/ui/check-circle';

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const GRID_DAYS = 30;

/** YYYY-MM-DD in local time. */
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The last `count` days, oldest first, ending today. */
function lastDays(count: number) {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (count - 1 - i));
    return { date: ymd(d), weekday: d.getDay(), day: d.getDate() };
  });
}

const isDueOn = (habit: HabitItem, weekday: number) => !habit.targetDays?.length || habit.targetDays.includes(weekday);

export function HabitsView() {
  const { habits, addHabit, updateHabit, toggleHabitForDate, deleteHabit } = useApp();
  const { confirm, confirmDialog } = useConfirm();
  const [isCoachOpen, setIsCoachOpen] = useState(false);
  const [view, setView] = useState<'list' | 'grid'>('list');

  const todayStr = getTodayDateString();
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const week = lastDays(7);
  const selectedWeekday = new Date(`${selectedDate}T12:00:00`).getDay();

  // Add / edit form: just a name, a colour and the days.
  const [editing, setEditing] = useState<HabitItem | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [color, setColor] = useState(HABIT_COLORS[0]);
  const [days, setDays] = useState<number[]>(EVERY_DAY);

  const openForm = (habit: HabitItem | null) => {
    setEditing(habit);
    setTitle(habit?.title ?? '');
    // New habits get the next colour in line, so the list looks varied.
    setColor(habit?.color ?? HABIT_COLORS[habits.length % HABIT_COLORS.length]);
    setDays(habit?.targetDays?.length ? habit.targetDays : EVERY_DAY);
    setIsFormOpen(true);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editing) {
      updateHabit(editing.id, { title: title.trim(), color, targetDays: days });
    } else {
      addHabit({ title: title.trim(), color, targetDays: days, category: 'Health', icon: 'Zap', priority: 'high' });
    }
    setIsFormOpen(false);
  };

  const remove = async (habit: HabitItem) => {
    const ok = await confirm({
      title: `Delete "${habit.title}"?`,
      description: 'Its streak and history go with it.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (ok) deleteHabit(habit.id);
  };

  const dueOnSelected = habits.filter((h) => isDueOn(h, selectedWeekday));
  const doneOnSelected = dueOnSelected.filter((h) => h.completedDates.includes(selectedDate)).length;

  return (
    <ModuleContainer>
      <HabitCoachModal isOpen={isCoachOpen} onClose={() => setIsCoachOpen(false)} />
      {confirmDialog}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageHeading title="Habits" subtitle="Small things, every day." />
        <div className="flex items-center gap-2">
          <SegmentedTabs
            value={view}
            onChange={setView}
            options={[
              { value: 'list', label: 'Today', icon: <List className="w-3.5 h-3.5" /> },
              { value: 'grid', label: '30 days', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
            ]}
          />
          <MoreMenu items={[{ label: 'Habit coach', icon: <Sparkles className="w-4 h-4 text-primary" />, onSelect: () => setIsCoachOpen(true) }]} />
          <ToolbarButton icon={<Plus className="w-3.5 h-3.5" />} label="Add habit" onClick={() => openForm(null)} />
        </div>
      </div>

      {habits.length === 0 ? (
        <div className="p-12 text-center rounded-3xl ios-card space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-foreground">Start with one small habit</h3>
            <p className="text-xs text-muted-foreground max-w-xs mx-auto">Drink water, walk 10 minutes, read 5 pages. Small is how it sticks.</p>
          </div>
          <Button type="button" onClick={() => openForm(null)} className="rounded-xl text-xs gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Add a habit
          </Button>
        </div>
      ) : view === 'list' ? (
        <>
          {/* Pick a day from the last week */}
          <div className="p-2 rounded-2xl ios-card grid grid-cols-7 gap-1 sm:gap-2 text-center">
            {week.map((d) => {
              const on = selectedDate === d.date;
              return (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => setSelectedDate(d.date)}
                  className={cn(
                    'py-2 rounded-xl flex flex-col items-center transition cursor-pointer',
                    on ? 'bg-primary text-white shadow-sm' : d.date === todayStr ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted',
                  )}
                >
                  <span className="text-[10px] uppercase font-bold">{WEEKDAY[d.weekday]}</span>
                  <span className="text-sm font-bold">{d.day}</span>
                </button>
              );
            })}
          </div>

          <p className="text-xs font-semibold text-muted-foreground px-1">
            {doneOnSelected} of {dueOnSelected.length} done {selectedDate === todayStr ? 'today' : ''}
          </p>

          <div className="space-y-2">
            {dueOnSelected.map((habit) => {
              const done = habit.completedDates.includes(selectedDate);
              return (
                <div key={habit.id} className="group p-3 sm:p-3.5 rounded-2xl ios-card flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggleHabitForDate(habit.id, selectedDate)}
                    aria-pressed={done}
                    aria-label={`Mark ${habit.title} ${done ? 'not done' : 'done'}`}
                    className="p-0.5 -m-0.5 rounded-full shrink-0 cursor-pointer active:scale-90 transition-transform"
                  >
                    <CheckCircle checked={done} color={habit.color} />
                  </button>
                  {/* One line: title, then the streak beside it, so the row never changes height. */}
                  <div className="min-w-0 flex-1 flex items-center gap-2">
                    <p className={cn('text-sm font-semibold truncate', done ? 'text-muted-foreground line-through' : 'text-card-foreground')}>{habit.title}</p>
                    {habit.streak > 0 && (
                      <span
                        key={habit.streak}
                        title={`${habit.streak} day streak`}
                        className="shrink-0 inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-500 tabular-nums animate-fade-in"
                      >
                        <Flame className="w-3.5 h-3.5 fill-current" /> {habit.streak}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition">
                    <button type="button" onClick={() => openForm(habit)} aria-label={`Edit ${habit.title}`} className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 cursor-pointer">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => remove(habit)} aria-label={`Delete ${habit.title}`} className="p-1.5 rounded-lg text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
            {dueOnSelected.length === 0 && <p className="text-xs text-muted-foreground p-4 text-center ios-card rounded-2xl">No habits on this day.</p>}
          </div>
        </>
      ) : (
        <HabitGrid habits={habits} today={todayStr} onToggle={toggleHabitForDate} onEdit={openForm} />
      )}

      <Modal isOpen={isFormOpen} onClose={() => setIsFormOpen(false)} title={editing ? 'Edit habit' : 'New habit'} maxWidth="md">
        <form onSubmit={save} className="space-y-4 pt-1">
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Habit</label>
            <Input autoFocus required maxLength={255} placeholder="e.g. Drink 8 glasses of water" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-2">Colour</label>
            <HabitColorPicker value={color} onChange={setColor} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-2">Days</label>
            <HabitDaysPicker value={days} onChange={setDays} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
            <Button type="button" variant="ghost" onClick={() => setIsFormOpen(false)} className="rounded-xl text-xs">
              Cancel
            </Button>
            <Button type="submit" className="rounded-xl text-xs px-5">
              {editing ? 'Save' : 'Add habit'}
            </Button>
          </div>
        </form>
      </Modal>
    </ModuleContainer>
  );
}

/** Habits down the left, the last 30 days across. Tap a box to tick that day. */
function HabitGrid({
  habits,
  today,
  onToggle,
  onEdit,
}: {
  habits: HabitItem[];
  today: string;
  onToggle: (id: string, date: string) => void;
  onEdit: (habit: HabitItem) => void;
}) {
  const days = lastDays(GRID_DAYS);
  const scroller = useRef<HTMLDivElement>(null);

  // Start scrolled to today (the right end).
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, []);

  return (
    <div className="ios-card rounded-3xl overflow-hidden">
      <div ref={scroller} className="overflow-x-auto no-scrollbar">
        <table className="border-separate border-spacing-0 text-xs">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-card text-left font-semibold text-muted-foreground px-3 sm:px-4 py-3 min-w-28 sm:min-w-48">Habit</th>
              {days.map((d) => (
                <th key={d.date} className={cn('px-0.5 py-2 font-semibold', d.date === today ? 'text-primary' : 'text-muted-foreground')}>
                  <div className="w-7 flex flex-col items-center leading-tight">
                    <span className="text-[9px] uppercase">{WEEKDAY[d.weekday].slice(0, 1)}</span>
                    <span className="text-[11px]">{d.day}</span>
                  </div>
                </th>
              ))}
              <th className="px-3" />
            </tr>
          </thead>
          <tbody>
            {habits.map((habit) => {
              const done = new Set(habit.completedDates);
              const count = days.filter((d) => done.has(d.date)).length;
              return (
                <tr key={habit.id} className="group">
                  <td className="sticky left-0 z-10 bg-card px-3 sm:px-4 py-1.5 border-t border-border/50">
                    <button type="button" onClick={() => onEdit(habit)} className="flex items-center gap-2 min-w-0 max-w-28 sm:max-w-44 text-left cursor-pointer" title="Edit habit">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: habit.color }} />
                      <span className="truncate font-semibold text-card-foreground">{habit.title}</span>
                    </button>
                  </td>
                  {days.map((d) => {
                    const on = done.has(d.date);
                    const due = isDueOn(habit, d.weekday);
                    return (
                      <td key={d.date} className="px-0.5 py-1.5 border-t border-border/50 text-center">
                        <button
                          type="button"
                          onClick={() => onToggle(habit.id, d.date)}
                          aria-pressed={on}
                          aria-label={`${habit.title}, ${d.date}`}
                          style={on ? { backgroundColor: habit.color, borderColor: habit.color } : undefined}
                          className={cn(
                            'w-6 h-6 rounded-md border flex items-center justify-center mx-auto transition active:scale-90 cursor-pointer',
                            !on && (due ? 'border-border hover:border-foreground/40' : 'border-dashed border-border/50 opacity-50'),
                            d.date === today && !on && 'border-primary/60',
                          )}
                        >
                          {on && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />}
                        </button>
                      </td>
                    );
                  })}
                  <td className="px-3 py-1.5 border-t border-border/50 text-right font-bold tabular-nums text-muted-foreground whitespace-nowrap">
                    {count}/{GRID_DAYS}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
