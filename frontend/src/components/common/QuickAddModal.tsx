"use client";

import React, { useState } from "react";
import { useApp } from "@/lib/store";
import {
  CheckSquare,
  Zap,
  Calendar as CalendarIcon,
  IndianRupee,
  Target,
  Bookmark,
  Sparkles,
  FileText,
  Check,
  X,
} from "lucide-react";
import { getTodayDateString } from "@/lib/utils";
import type { PriorityLevel, TaskRecurrence, TransactionItem } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { CustomDatePicker } from "@/components/ui/date-picker";
import { CustomTimePicker } from "@/components/ui/time-picker";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { ChipChoice } from "@/components/ui/chip-choice";
import { PriorityPicker } from "@/components/tasks/PriorityPicker";
import { NOTE_COLORS } from "@/modules/notes/NotesView";
import { EVERY_DAY, HABIT_COLORS, HabitColorPicker } from "@/modules/habits/HabitFields";
import { PAYMENT_METHODS, TX_CATEGORIES } from "@/modules/finance/financeOptions";
import { AmountInput, TypeToggle } from "@/modules/finance/AmountInput";
import { categoryFromUrl } from "@/modules/bookmarks/linkPreview";

type Tab = "task" | "note" | "habit" | "event" | "expense" | "goal" | "bookmark";
type Repeat = "none" | TaskRecurrence["freq"];

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "task", label: "Task", icon: CheckSquare },
  { id: "note", label: "Note", icon: FileText },
  { id: "habit", label: "Habit", icon: Zap },
  { id: "event", label: "Event", icon: CalendarIcon },
  { id: "expense", label: "Finance", icon: IndianRupee },
  { id: "goal", label: "Goal", icon: Target },
  { id: "bookmark", label: "Resource", icon: Bookmark },
];

const REPEATS: Repeat[] = ["none", "daily", "weekdays", "weekly", "monthly"];
const REPEAT_LABEL: Record<Repeat, string> = { none: "Never", daily: "Daily", weekdays: "Weekdays", weekly: "Weekly", monthly: "Monthly" };

const LABEL = "block text-xs font-semibold text-muted-foreground mb-1.5";
const TEXTAREA =
  "w-full px-3.5 py-2.5 rounded-xl bg-muted/50 border border-border text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-none";

/** The same short forms as each page, in one place. */
export function QuickAddModal() {
  const { isQuickAddOpen, closeQuickAdd, addTask, addHabit, addCalendarEvent, addTransaction, addGoal, addBookmark, addNote, habits } = useApp();
  const [activeTab, setActiveTab] = useState<Tab>("task");

  // Task: title, notes, priority, date, time, repeat
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDesc, setTaskDesc] = useState("");
  const [taskPriority, setTaskPriority] = useState<PriorityLevel>("P2");
  const [taskDueDate, setTaskDueDate] = useState(getTodayDateString());
  const [taskDueTime, setTaskDueTime] = useState("");
  const [taskRepeat, setTaskRepeat] = useState<Repeat>("none");

  // Note: title, text, colour
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteColor, setNoteColor] = useState(NOTE_COLORS[0].hex);

  // Habit: name and colour
  const [habitTitle, setHabitTitle] = useState("");
  const [habitColor, setHabitColor] = useState<string | null>(null);

  // Event
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState(getTodayDateString());
  const [eventStart, setEventStart] = useState("10:00");
  const [eventEnd, setEventEnd] = useState("11:00");

  // Money: type, amount, what for, category, paid with, date
  const [txTitle, setTxTitle] = useState("");
  const [txAmount, setTxAmount] = useState("");
  const [txType, setTxType] = useState<TransactionItem["type"]>("expense");
  const [txCategory, setTxCategory] = useState<TransactionItem["category"]>("Food");
  const [txPayment, setTxPayment] = useState<TransactionItem["paymentMethod"]>("UPI");
  const [txDate, setTxDate] = useState(getTodayDateString());

  // Goal: title, deadline, milestones
  const [goalTitle, setGoalTitle] = useState("");
  const [goalDeadline, setGoalDeadline] = useState("");
  const [goalMilestonesInput, setGoalMilestonesInput] = useState("");

  // Resource: link and optional title
  const [bmTitle, setBmTitle] = useState("");
  const [bmUrl, setBmUrl] = useState("");

  if (!isQuickAddOpen) return null;

  // New habits get the next colour in line unless the user picks one.
  const habitColorValue = habitColor ?? HABIT_COLORS[habits.length % HABIT_COLORS.length];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (activeTab === "task" && taskTitle.trim()) {
      const weekday = new Date(`${taskDueDate}T12:00:00`).getDay();
      addTask({
        title: taskTitle.trim(),
        description: taskDesc.trim() || undefined,
        priority: taskPriority,
        dueDate: taskDueDate,
        dueTime: taskDueTime || undefined,
        recurrence: taskRepeat === "none" ? null : taskRepeat === "weekly" ? { freq: "weekly", days: [weekday] } : { freq: taskRepeat },
        category: "Work",
        tags: [],
        subtasks: [],
        completed: false,
        quadrant: taskPriority === "P1" ? "urgent-important" : "notUrgent-important",
      });
      setTaskTitle("");
      setTaskDesc("");
      setTaskDueTime("");
      setTaskRepeat("none");
    } else if (activeTab === "note" && (noteTitle.trim() || noteContent.trim())) {
      addNote({
        title: noteTitle.trim() || noteContent.trim().split("\n")[0].slice(0, 80),
        content: noteContent.trim() || noteTitle.trim(),
        color: noteColor,
        isPinned: false,
        tags: [],
      });
      setNoteTitle("");
      setNoteContent("");
    } else if (activeTab === "habit" && habitTitle.trim()) {
      addHabit({
        title: habitTitle.trim(),
        color: habitColorValue,
        targetDays: EVERY_DAY,
        priority: "high",
        category: "Health",
        icon: "Zap",
      });
      setHabitTitle("");
      setHabitColor(null);
    } else if (activeTab === "event" && eventTitle.trim()) {
      addCalendarEvent({
        title: eventTitle.trim(),
        date: eventDate,
        startTime: eventStart,
        endTime: eventEnd,
        category: "personal",
        color: "#0052FF",
      });
      setEventTitle("");
    } else if (activeTab === "expense" && txTitle.trim() && Number(txAmount) > 0) {
      addTransaction({
        title: txTitle.trim(),
        amount: parseFloat(txAmount) || 0,
        category: txCategory,
        type: txType,
        date: txDate,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        paymentMethod: txPayment,
      });
      setTxTitle("");
      setTxAmount("");
      setTxDate(getTodayDateString());
    } else if (activeTab === "goal" && goalTitle.trim()) {
      addGoal({
        title: goalTitle.trim(),
        category: "Personal",
        timeframe: "yearly",
        deadline: goalDeadline || null,
        kind: "project",
        milestones: goalMilestonesInput
          .split("\n")
          .map((m) => m.trim())
          .filter(Boolean)
          .map((title) => ({ title })),
      });
      setGoalTitle("");
      setGoalDeadline("");
      setGoalMilestonesInput("");
    } else if (activeTab === "bookmark" && bmUrl.trim()) {
      const url = /^https?:\/\//i.test(bmUrl.trim()) ? bmUrl.trim() : `https://${bmUrl.trim()}`;
      const category = categoryFromUrl(url);
      addBookmark({
        title: bmTitle.trim(),
        url,
        category,
        type: category === "YouTube" ? "video" : category === "GitHub" ? "repo" : "link",
        tags: [],
        isFavorite: false,
        isRead: false,
      });
      setBmTitle("");
      setBmUrl("");
    }

    closeQuickAdd();
  };

  return (
    <Modal isOpen={isQuickAddOpen} onClose={closeQuickAdd} title="Quick add" icon={<Sparkles className="w-4 h-4" />} topAccentColor="var(--primary)" maxWidth="lg">
      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1 pb-2 border-b border-border/60">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <Button
              key={tab.id}
              type="button"
              variant={isActive ? "default" : "ghost"}
              size="sm"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs whitespace-nowrap transition cursor-pointer ${
                isActive ? "bg-primary text-primary-foreground shadow-xs font-bold" : "text-muted-foreground hover:text-foreground hover:bg-muted font-semibold"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </Button>
          );
        })}
      </div>

      <form onSubmit={handleSubmit} className="pt-4 space-y-4 px-1 py-1">
        {activeTab === "task" && (
          <>
            <Input autoFocus type="text" required value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="What do you need to do?" />
            <textarea rows={2} value={taskDesc} onChange={(e) => setTaskDesc(e.target.value)} placeholder="Notes (optional)" className={TEXTAREA} />
            <div>
              <label className={LABEL}>Priority</label>
              <PriorityPicker value={taskPriority} onChange={setTaskPriority} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL}>Due date</label>
                <CustomDatePicker value={taskDueDate} onChange={(val) => setTaskDueDate(val || getTodayDateString())} />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Time (optional)</label>
                  {taskDueTime && (
                    <button type="button" onClick={() => setTaskDueTime("")} className="text-[10px] text-muted-foreground hover:text-rose-500 flex items-center gap-0.5 cursor-pointer">
                      <X className="w-2.5 h-2.5" /> Clear
                    </button>
                  )}
                </div>
                <CustomTimePicker value={taskDueTime} onChange={setTaskDueTime} />
              </div>
            </div>
            <div>
              <label className={LABEL}>Repeat</label>
              <ChipChoice value={taskRepeat} onChange={setTaskRepeat} options={REPEATS} label={(r) => REPEAT_LABEL[r]} />
            </div>
          </>
        )}

        {activeTab === "note" && (
          <>
            <Input autoFocus type="text" value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} placeholder="Title (optional)" />
            <textarea rows={4} value={noteContent} onChange={(e) => setNoteContent(e.target.value)} placeholder="Write anything…" className={TEXTAREA} />
            <div className="flex items-center gap-2">
              {NOTE_COLORS.map((c) => {
                const isSelected = noteColor === c.hex;
                return (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setNoteColor(c.hex)}
                    title={c.name}
                    aria-label={c.name}
                    style={{ backgroundColor: c.hex }}
                    className={`w-7 h-7 rounded-full flex items-center justify-center transition cursor-pointer border border-black/10 ${
                      isSelected ? "ring-2 ring-offset-2 ring-offset-card ring-foreground" : "opacity-80 hover:opacity-100"
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5 text-foreground" strokeWidth={3} />}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {activeTab === "habit" && (
          <>
            <Input autoFocus type="text" required maxLength={255} value={habitTitle} onChange={(e) => setHabitTitle(e.target.value)} placeholder="e.g. Drink 8 glasses of water" />
            <div>
              <label className={LABEL}>Colour</label>
              <HabitColorPicker value={habitColorValue} onChange={setHabitColor} />
            </div>
          </>
        )}

        {activeTab === "event" && (
          <>
            <Input autoFocus type="text" required value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder="e.g. Call with mentor" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="min-w-0">
                <label className={LABEL}>Date</label>
                <CustomDatePicker value={eventDate} onChange={setEventDate} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={LABEL}>Start</label>
                  <CustomTimePicker value={eventStart} onChange={setEventStart} />
                </div>
                <div>
                  <label className={LABEL}>End</label>
                  <CustomTimePicker value={eventEnd} onChange={setEventEnd} />
                </div>
              </div>
            </div>
          </>
        )}

        {activeTab === "expense" && (
          <>
            <TypeToggle
              value={txType}
              onChange={(t) => {
                setTxType(t);
                setTxCategory(TX_CATEGORIES[t][0]);
              }}
            />
            <AmountInput key={txType} value={txAmount} onChange={setTxAmount} tone={txType} />
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
              <Input type="text" required value={txTitle} onChange={(e) => setTxTitle(e.target.value)} placeholder={txType === "expense" ? "What for? e.g. Lunch" : "From? e.g. Salary"} />
              <CustomDatePicker value={txDate} onChange={setTxDate} className="sm:w-36" />
            </div>
            <div>
              <label className={LABEL}>Category</label>
              <ChipChoice value={txCategory} onChange={setTxCategory} options={TX_CATEGORIES[txType]} />
            </div>
            <div>
              <label className={LABEL}>{txType === "expense" ? "Paid with" : "Received via"}</label>
              <ChipChoice value={txPayment} onChange={setTxPayment} options={PAYMENT_METHODS} />
            </div>
          </>
        )}

        {activeTab === "goal" && (
          <>
            <Input autoFocus type="text" required value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} placeholder="What do you want to achieve?" />
            <div>
              <label className={LABEL}>Deadline (optional)</label>
              <CustomDatePicker value={goalDeadline} onChange={setGoalDeadline} placeholder="No deadline" />
            </div>
            <div>
              <label className={LABEL}>Milestones (one per line, optional)</label>
              <textarea rows={3} value={goalMilestonesInput} onChange={(e) => setGoalMilestonesInput(e.target.value)} className={TEXTAREA} />
            </div>
          </>
        )}

        {activeTab === "bookmark" && (
          <>
            <Input autoFocus type="text" inputMode="url" required value={bmUrl} onChange={(e) => setBmUrl(e.target.value)} placeholder="Paste a link: YouTube, article, GitHub…" />
            <Input type="text" maxLength={255} value={bmTitle} onChange={(e) => setBmTitle(e.target.value)} placeholder="Title (optional, we'll use the page's)" />
          </>
        )}

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
          <Button type="button" variant="outline" onClick={closeQuickAdd} className="text-xs font-semibold px-4 py-2 rounded-xl cursor-pointer">
            Cancel
          </Button>
          <Button type="submit" className="text-xs font-bold px-5 py-2 rounded-xl cursor-pointer">
            Add
          </Button>
        </div>
      </form>
    </Modal>
  );
}
