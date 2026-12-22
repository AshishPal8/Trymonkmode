"use client";

import React, { useEffect, useState } from "react";
import { useApp } from "@/lib/store";
import {
  Plus,
  Clock,
  Trash2,
  ListTodo,
  Search,
  Pencil,
  X,
  Sparkles,
  ChevronDown,
  Check,
  LayoutTemplate,
  SlidersHorizontal,
} from "lucide-react";
import { formatDatePretty, getTodayDateString } from "@/lib/utils";
import { PriorityLevel, TaskItem, TaskRecurrence } from "@/lib/types";
import { useAiStore } from "@/stores/aiStore";
import { RescheduleModal } from "@/components/ai/TaskAiModals";
import { TemplatesModal } from "./TemplatesModal";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { ModuleContainer } from "@/components/layout/ModuleContainer";
import { MoreMenu } from "@/components/layout/MoreMenu";
import { PageToolbar, ToolbarButton, TOOLBAR_CONTROL } from "@/components/layout/PageToolbar";
import { CustomSelect } from "@/components/ui/select";
import { CustomDatePicker } from "@/components/ui/date-picker";
import { CustomTimePicker } from "@/components/ui/time-picker";
import { PRIORITIES, PriorityPicker, priorityColor, priorityLabel } from "@/components/tasks/PriorityPicker";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { CheckCircle } from "@/components/ui/check-circle";

/** The task form keeps only what people fill in every time. */
interface TaskFormData {
  title: string;
  description: string;
  priority: PriorityLevel;
  dueDate: string;
  dueTime: string;
  repeat: "none" | TaskRecurrence["freq"];
  repeatDays: number[];
}

const REPEAT_LABEL: Record<TaskRecurrence["freq"], string> = { daily: "Daily", weekdays: "Weekdays", weekly: "Weekly", monthly: "Monthly" };
const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
const weekdayOf = (ymd: string) => new Date(`${ymd}T12:00:00`).getDay();

function toRecurrence(form: TaskFormData): TaskRecurrence | null {
  if (form.repeat === "none") return null;
  if (form.repeat === "weekly") return { freq: "weekly", days: form.repeatDays.length ? [...form.repeatDays].sort() : [weekdayOf(form.dueDate)] };
  return { freq: form.repeat };
}

const INITIAL_TASK_FORM: TaskFormData = {
  title: "",
  description: "",
  priority: "P2",
  dueDate: getTodayDateString(),
  dueTime: "",
  repeat: "none",
  repeatDays: [],
};

const TAB_OPTIONS = [
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "inbox", label: "Inbox" },
  { id: "completed", label: "Done" },
] as const;
const PRIORITY_OPTIONS = [
  { value: "all", label: "All priorities" },
  ...PRIORITIES.map((p) => ({ value: p.value, label: p.label })),
];

export function TasksView() {
  const { tasks, addTask, updateTask, toggleTask, deleteTask, goals, loadModuleData } = useApp();

  // Goals are needed for the "Goal" picker and the goal chip on each task.
  useEffect(() => {
    loadModuleData("goals");
  }, [loadModuleData]);
  const goalById = new Map(goals.map((g) => [g.id, g]));
  const openPlanner = useAiStore((s) => s.openPlanner);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<
    "today" | "upcoming" | "inbox" | "completed"
  >("today");
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [showFilters, setShowFilters] = useState(false);

  // Single Unified Modal & Consolidated Form State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [taskForm, setTaskForm] = useState<TaskFormData>(INITIAL_TASK_FORM);

  const updateFormField = <K extends keyof TaskFormData>(
    key: K,
    value: TaskFormData[K]
  ) => {
    setTaskForm((prev) => ({ ...prev, [key]: value }));
  };

  const todayStr = getTodayDateString();
  const tabCount = (id: string) =>
    id === "today"
      ? tasks.filter((t) => t.dueDate === todayStr).length
      : id === "upcoming"
        ? tasks.filter((t) => t.dueDate > todayStr).length
        : id === "inbox"
          ? tasks.filter((t) => !t.completed).length
          : tasks.filter((t) => t.completed).length;
  const overdueCount = tasks.filter((t) => !t.completed && t.dueDate < todayStr).length;
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  /** Open tasks this one is still waiting on. */
  const waitingOn = (t: TaskItem) => (t.blockedBy ?? []).map((id) => taskById.get(id)).filter((d): d is TaskItem => !!d && !d.completed);
  const { confirm, confirmDialog } = useConfirm();
  const handleToggle = async (task: TaskItem) => {
    const blockers = waitingOn(task);
    if (!task.completed && blockers.length) {
      const ok = await confirm({
        title: "This task is waiting on another",
        description: `"${blockers[0].title}"${blockers.length > 1 ? ` and ${blockers.length - 1} more` : ""} isn't done yet. Mark this one done anyway?`,
        confirmLabel: "Mark done",
      });
      if (!ok) return;
    }
    toggleTask(task.id);
  };

  const filteredTasks = tasks.filter((t) => {
    if (
      searchQuery.trim() &&
      !t.title.toLowerCase().includes(searchQuery.toLowerCase())
    )
      return false;
    if (priorityFilter !== "all" && (t.priority === "P4" ? "P3" : t.priority) !== priorityFilter) return false;
    if (activeTab === "today")
      return t.dueDate === todayStr || (!t.completed && t.dueDate < todayStr);
    if (activeTab === "upcoming") return t.dueDate > todayStr;
    if (activeTab === "inbox") return !t.completed;
    if (activeTab === "completed") return t.completed;
    return true;
  });

  const openCreateModal = () => {
    setEditingTask(null);
    setTaskForm({
      ...INITIAL_TASK_FORM,
      dueDate: getTodayDateString(),
    });
    setIsModalOpen(true);
  };

  const openEditModal = (task: TaskItem) => {
    setEditingTask(task);
    setTaskForm({
      title: task.title,
      description: task.description || "",
      priority: task.priority,
      dueDate: task.dueDate || getTodayDateString(),
      dueTime: task.dueTime || "",
      repeat: task.recurrence?.freq ?? "none",
      repeatDays: task.recurrence?.days ?? [],
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingTask(null);
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskForm.title.trim()) return;
    // Only the fields on the form. Goal, steps and tags set elsewhere stay as they are.
    const fields = {
      title: taskForm.title.trim(),
      description: taskForm.description.trim() || undefined,
      priority: taskForm.priority,
      dueDate: taskForm.dueDate,
      dueTime: taskForm.dueTime.trim() || undefined,
      recurrence: toRecurrence(taskForm),
      quadrant: taskForm.priority === "P1" ? ("urgent-important" as const) : ("notUrgent-important" as const),
    };

    if (editingTask) {
      updateTask(editingTask.id, fields);
    } else {
      addTask({ ...fields, category: "Work", tags: [], subtasks: [], completed: false });
    }
    closeModal();
  };

  return (
    <ModuleContainer>
      {/* One row: list picker on the left; filters, ⋯ and add on the right */}
      <div className="space-y-2">
        <PageToolbar
        title="Tasks"
        subtitle="What you need to get done."
          left={
            <CustomSelect
              className={`${TOOLBAR_CONTROL} sm:w-44`}
              value={activeTab}
              onChange={(v) => setActiveTab(v as typeof activeTab)}
              options={TAB_OPTIONS.map((t) => ({ value: t.id, label: `${t.label} · ${tabCount(t.id)}` }))}
            />
          }
        >
          <CustomSelect
            className={`${TOOLBAR_CONTROL} hidden sm:flex w-36`}
            value={priorityFilter}
            onChange={setPriorityFilter}
            options={PRIORITY_OPTIONS}
          />
          <Input
            leftIcon={<Search className="w-3.5 h-3.5" />}
            placeholder="Search tasks"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onClear={() => setSearchQuery("")}
            containerClassName="hidden sm:flex w-40 lg:w-52"
            className={`${TOOLBAR_CONTROL} py-0`}
          />
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            aria-label={showFilters ? "Hide filters" : "Search and filter"}
            aria-pressed={showFilters}
            className={`sm:hidden h-9 w-9 shrink-0 rounded-xl border flex items-center justify-center cursor-pointer ${
              showFilters || priorityFilter !== "all" || searchQuery
                ? "border-primary bg-primary/10 text-primary"
                : "border-border bg-card text-muted-foreground"
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <MoreMenu
            items={[
              { label: `Reschedule ${overdueCount} overdue`, icon: <Sparkles className="w-4 h-4 text-rose-500" />, onSelect: () => setIsRescheduleOpen(true), hidden: overdueCount === 0 },
              { label: "Plan my day", icon: <Sparkles className="w-4 h-4 text-primary" />, onSelect: openPlanner },
              { label: "Templates", icon: <LayoutTemplate className="w-4 h-4 text-primary" />, onSelect: () => setIsTemplatesOpen(true) },
            ]}
          />
          <ToolbarButton icon={<Plus className="w-3.5 h-3.5" />} label="New task" onClick={openCreateModal} />
        </PageToolbar>
        {showFilters && (
          <div className="sm:hidden flex items-center gap-2">
            <Input
              leftIcon={<Search className="w-3.5 h-3.5" />}
              placeholder="Search tasks"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onClear={() => setSearchQuery("")}
              containerClassName="flex-1"
              className={`${TOOLBAR_CONTROL} py-0`}
              autoFocus
            />
            <CustomSelect className={`${TOOLBAR_CONTROL} w-32 shrink-0`} value={priorityFilter} onChange={setPriorityFilter} options={PRIORITY_OPTIONS} />
          </div>
        )}
      </div>

      {/* Task List Items */}
      <div className="space-y-2">
        {filteredTasks.length === 0 ? (
          <div className="p-12 text-center rounded-3xl ios-card border border-border space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-muted/60 text-muted-foreground flex items-center justify-center mx-auto shadow-sm">
              <ListTodo className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-foreground">
                No tasks in this list
              </h3>
              <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                Your task queue is clear. Create your first task to start
                organizing your day.
              </p>
            </div>
            <Button
              type="button"
              onClick={openCreateModal}
              className="bg-primary hover:bg-primary-hover text-white text-xs font-semibold rounded-xl px-4 py-2 shadow-sm cursor-pointer inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Task</span>
            </Button>
          </div>
        ) : (
          filteredTasks.map((task) => (
            <div
              key={task.id}
              className={`p-3.5 rounded-2xl ios-card transition hover:border-primary/30 ${
                task.completed ? "opacity-50" : ""
              }`}
            >
            <div className="flex items-center justify-between gap-3">
              {/* Checkbox + Title */}
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => handleToggle(task)}
                  aria-pressed={task.completed}
                  aria-label={task.completed ? `Mark ${task.title} not done` : `Mark ${task.title} done`}
                  className="p-0.5 -m-0.5 rounded-full cursor-pointer active:scale-90 transition-transform"
                >
                  <CheckCircle checked={task.completed} />
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: priorityColor(task.priority) }}
                      title={`${priorityLabel(task.priority)} priority`}
                    />
                    <span
                      className={`text-xs sm:text-sm font-medium truncate ${
                        task.completed
                          ? "line-through text-muted-foreground"
                          : "text-card-foreground"
                      }`}
                    >
                      {task.title}
                    </span>
                    {task.goalId && goalById.get(task.goalId) && (
                      <span
                        className="text-[10px] px-1.5 py-0.5 rounded-md font-semibold flex items-center gap-1 max-w-40 truncate"
                        style={{
                          color: goalById.get(task.goalId)!.color,
                          backgroundColor: `${goalById.get(task.goalId)!.color}1A`,
                        }}
                        title="Part of this goal"
                      >
                        🎯 {goalById.get(task.goalId)!.title}
                      </span>
                    )}
                    {task.dueTime && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground font-mono flex items-center gap-1">
                        <Clock className="w-2.5 h-2.5" />
                        {task.dueTime}
                      </span>
                    )}
                    {waitingOn(task).length > 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-400 font-semibold max-w-48 truncate" title={`Waiting on: ${waitingOn(task).map((d) => d.title).join(", ")}`}>
                        🔒 Waiting on {waitingOn(task)[0].title}
                        {waitingOn(task).length > 1 ? ` +${waitingOn(task).length - 1}` : ""}
                      </span>
                    )}
                    {task.recurrence && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-primary/10 text-primary font-semibold" title="Repeats">
                        🔁 {REPEAT_LABEL[task.recurrence.freq]}
                      </span>
                    )}
                    {task.subtasks?.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(expandedId === task.id ? null : task.id)}
                        className="text-[10px] px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground font-semibold flex items-center gap-0.5 hover:text-foreground cursor-pointer"
                        aria-expanded={expandedId === task.id}
                        title="Show steps"
                      >
                        {task.subtasks.filter((s) => s.completed).length}/{task.subtasks.length} steps
                        <ChevronDown className={`w-2.5 h-2.5 transition ${expandedId === task.id ? "rotate-180" : ""}`} />
                      </button>
                    )}
                  </div>

                  {task.description && (
                    <p className="text-[11px] text-muted-foreground truncate ml-4 mt-0.5">
                      {task.description}
                    </p>
                  )}
                </div>
              </div>

              {/* Due Date + Edit & Delete Actions */}
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-mono text-muted-foreground hidden sm:inline-block">
                  {formatDatePretty(task.dueDate)}
                </span>

                <button
                  onClick={() => openEditModal(task)}
                  className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition cursor-pointer"
                  title="Edit Task"
                  aria-label="Edit Task"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => deleteTask(task.id)}
                  className="p-1.5 text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition cursor-pointer"
                  title="Delete Task"
                  aria-label="Delete Task"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {expandedId === task.id && task.subtasks?.length > 0 && (
              <ul className="mt-2 ml-8 space-y-1">
                {task.subtasks.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() =>
                        updateTask(
                          task.id,
                          { subtasks: task.subtasks.map((x) => (x.id === s.id ? { ...x, completed: !x.completed } : x)) },
                          { silent: true },
                        )
                      }
                      className="flex items-center gap-2 text-xs text-left cursor-pointer group"
                    >
                      <span
                        className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                          s.completed ? "bg-primary border-primary text-primary-foreground" : "border-muted-foreground/50 group-hover:border-primary"
                        }`}
                      >
                        {s.completed && <Check className="w-2.5 h-2.5" />}
                      </span>
                      <span className={s.completed ? "line-through text-muted-foreground" : "text-foreground"}>{s.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            </div>
          ))
        )}
      </div>

      {confirmDialog}
      <TemplatesModal isOpen={isTemplatesOpen} onClose={() => setIsTemplatesOpen(false)} />
      <RescheduleModal isOpen={isRescheduleOpen} onClose={() => setIsRescheduleOpen(false)} overdueCount={overdueCount} />

      {/* SINGLE UNIFIED ADD / EDIT TASK MODAL */}
      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={editingTask ? "Edit task" : "New task"}
        icon={
          editingTask ? (
            <Pencil className="w-4 h-4" />
          ) : (
            <ListTodo className="w-4 h-4" />
          )
        }
        topAccentColor="var(--primary)"
        maxWidth="md"
      >
        <form onSubmit={handleSaveTask} className="space-y-3.5 pt-1">
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">
              Title
            </label>
            <Input
              type="text"
              required
              placeholder="What do you need to do?"
              value={taskForm.title}
              onChange={(e) => updateFormField("title", e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">
              Description
            </label>
            <textarea
              rows={2}
              placeholder="Notes (optional)"
              value={taskForm.description}
              onChange={(e) => updateFormField("description", e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-muted/50 border border-border text-xs focus:outline-none focus:ring-2 focus:ring-primary text-foreground transition resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Priority</label>
            <PriorityPicker value={taskForm.priority} onChange={(p) => updateFormField("priority", p)} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Due date</label>
              <CustomDatePicker value={taskForm.dueDate} onChange={(val) => updateFormField("dueDate", val)} />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-muted-foreground">Time (optional)</label>
                {taskForm.dueTime && (
                  <button
                    type="button"
                    onClick={() => updateFormField("dueTime", "")}
                    className="text-[10px] text-muted-foreground hover:text-rose-500 transition flex items-center gap-0.5 cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" /> Clear
                  </button>
                )}
              </div>
              <CustomTimePicker value={taskForm.dueTime} onChange={(val) => updateFormField("dueTime", val)} />
            </div>
          </div>

          {/* Repeat */}
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Repeat</label>
            <div className="flex flex-wrap gap-1.5">
              {(["none", "daily", "weekdays", "weekly", "monthly"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => updateFormField("repeat", r)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                    taskForm.repeat === r ? "bg-primary text-primary-foreground border-transparent" : "border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {r === "none" ? "Never" : REPEAT_LABEL[r]}
                </button>
              ))}
            </div>
            {taskForm.repeat === "weekly" && (
              <div className="flex gap-1 mt-2" role="group" aria-label="Repeat on">
                {DAY_LETTERS.map((l, d) => {
                  const on = (taskForm.repeatDays.length ? taskForm.repeatDays : [weekdayOf(taskForm.dueDate)]).includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        const cur = taskForm.repeatDays.length ? taskForm.repeatDays : [weekdayOf(taskForm.dueDate)];
                        const nextDays = on ? cur.filter((x) => x !== d) : [...cur, d];
                        updateFormField("repeatDays", nextDays.length ? nextDays : cur);
                      }}
                      className={`w-7 h-7 rounded-full text-[11px] font-bold cursor-pointer ${on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                    >
                      {l}
                    </button>
                  );
                })}
              </div>
            )}
            {taskForm.repeat !== "none" && (
              <p className="text-[10px] text-muted-foreground mt-1">When you finish it, the next one is added automatically.</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border/60">
            <button
              type="button"
              onClick={closeModal}
              className="px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground rounded-xl transition cursor-pointer"
            >
              Cancel
            </button>
            <Button
              type="submit"
              className="bg-primary hover:bg-primary-hover text-white text-xs font-semibold rounded-xl px-5 py-2 shadow-sm cursor-pointer"
            >
              {editingTask ? "Save" : "Add task"}
            </Button>
          </div>
        </form>
      </Modal>
    </ModuleContainer>
  );
}
