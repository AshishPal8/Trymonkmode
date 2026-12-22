export type ThemeMode = "dark" | "light";

export type CategoryHub = "productivity" | "focus" | "mind" | "finance";

export type ActiveModuleId =
  | "dashboard"
  | "tasks"
  | "calendar"
  | "matrix"
  | "goals"
  | "pomodoro"
  | "stopwatch"
  | "habits"
  | "journal"
  | "notes"
  | "bookmarks"
  | "finance"
  | "analytics"
  | "leaderboard"
  | "challenges"
  | "groups"
  | "admin";

export interface AppPageItem {
  id: number;
  key: ActiveModuleId;
  name: string;
  path: string;
  hub: string;
  icon: string;
  orderIndex: number;
}

export interface UserProfile {
  name: string;
  /** Sign-in email (used to prefill checkout). */
  email?: string;
  avatar: string;
  title: string;
  bio?: string;
  theme?: ThemeMode;
  favorites?: ActiveModuleId[];
  timezone?: string;
  notificationsEnabled?: boolean;
  emailNotifications?: boolean;
  soundEffects?: boolean;
  reminderLeadMinutes?: number;
  notifyTaskReminders?: boolean;
  notifyEventReminders?: boolean;
  notifyHabitReminders?: boolean;
  restDays?: number[];
  role?: "superadmin" | "admin" | "user";
  planTier?: "free" | "pro" | "ai_ultra" | "lifetime";
  /** App accent colour ("cobalt" is the free default). */
  accent?: import("./themes").AccentId;
  /** Pro: ring around the avatar. */
  avatarFrame?: string;
  /** XP where the current level starts (for the progress bar). */
  levelStartXp?: number;
  /** Pomodoro settings saved on the server. */
  pomodoro?: { focus: number; shortBreak: number; longBreak: number; longBreakEvery: number };
  /** Pro: weekly focus target in minutes (null = none). */
  weeklyFocusGoalMinutes?: number | null;
  /** Pro: secret token for the calendar feed link (null = off). */
  calendarFeedToken?: string | null;
  level: number;
  xp: number;
  xpToNextLevel: number;
  streak: number;
  joinedDate: string;
}

export type PriorityLevel = "P1" | "P2" | "P3" | "P4";

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  description?: string;
  priority: PriorityLevel;
  dueDate: string; // YYYY-MM-DD
  dueTime?: string;
  category: string;
  tags: string[];
  subtasks: Subtask[];
  completed: boolean;
  completedAt?: string;
  quadrant:
    | "urgent-important"
    | "notUrgent-important"
    | "urgent-notImportant"
    | "notUrgent-notImportant";
  createdAt: string;
  goalId?: string | null;
  milestoneId?: string | null;
  /** Repeat rule; null/undefined = one-off. */
  recurrence?: TaskRecurrence | null;
  /** Ids of tasks that must be finished first (Pro). */
  blockedBy?: string[];
}

export interface TaskRecurrence {
  freq: "daily" | "weekdays" | "weekly" | "monthly";
  /** weekly: days of the week (0 = Sunday). */
  days?: number[];
}

export interface HabitItem {
  id: string;
  title: string;
  description?: string;
  /** Old habits may have a time; new ones don't ask for it. */
  timeFrom?: string;
  timeTo?: string;
  priority: "high" | "medium" | "low";
  category: string;
  /** The habit's colour (#RRGGBB), picked by the user. */
  color: string;
  icon: string;
  targetDays: number[];
  completedDates: string[]; // ['2026-08-26']
  streak: number;
  reminderEnabled?: boolean;
  reminderTime?: string;
  createdAt: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string;
  category: "deep-work" | "meeting" | "fitness" | "personal" | "learning";
  color: string;
  location?: string;
}

export type MoodType =
  | "ecstatic"
  | "happy"
  | "neutral"
  | "sad"
  | "stressed"
  | "down";

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  mood: MoodType;
  rating: number; // 1-5
  howWasYourDay: string;
  highlights: string;
  gratitude: string[];
  proudestAchievement: string;
  tomorrowPriority: string;
  improvements?: string;
  stickers: string[];
  affirmation: string;
  dailyPrompt?: string;
  dailyPromptAnswer?: string;
  isLocked?: boolean;
  createdAt: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  color: string; // Hex code for one of the 8 predefined aesthetic colors
  isPinned: boolean;
  tags: string[];
  createdAt: string;
  updatedAt?: string;
}

export type GoalKind = "project" | "target" | "focus";
export type GoalStatus = "active" | "paused" | "done";

export interface GoalMilestone {
  id: string;
  title: string;
  dueDate?: string | null;
  completed: boolean;
  taskTotal: number;
  taskDone: number;
}

/** A goal is also a project: milestones + linked tasks + focus time. */
export interface GoalItem {
  id: string;
  title: string;
  description?: string;
  why?: string;
  category: string;
  timeframe: string;
  kind: GoalKind;
  status: GoalStatus;
  targetMetric?: string;
  unit?: string;
  currentProgress: number;
  targetProgress: number;
  targetFocusMinutes?: number | null;
  startDate?: string | null;
  deadline?: string | null;
  color: string;
  icon: string;
  /** Shown on the dashboard; one goal at most. */
  isPinned: boolean;
  // Computed by the server
  progress: number; // 0-100
  focusMinutes: number;
  taskTotal: number;
  taskDone: number;
  nextTask?: { title: string; dueDate: string } | null;
  milestones: GoalMilestone[];
  createdAt: string;
}

/** What the create / edit form sends. */
export interface GoalInput {
  title: string;
  why?: string;
  description?: string;
  category?: string;
  timeframe?: string;
  kind?: GoalKind;
  status?: GoalStatus;
  unit?: string;
  currentProgress?: number;
  targetProgress?: number;
  targetFocusMinutes?: number;
  startDate?: string | null;
  deadline?: string | null;
  color?: string;
  icon?: string;
  isPinned?: boolean;
  milestones?: { title: string; dueDate?: string | null }[];
}

export interface BookmarkItem {
  id: string;
  title: string;
  url: string;
  category:
    | "GitHub"
    | "YouTube"
    | "Books"
    | "Articles"
    | "Tools"
    | "Websites"
    | "Courses";
  type: "repo" | "book" | "article" | "video" | "tool" | "link";
  tags: string[];
  notes?: string;
  /** Preview picture for the link (YouTube thumbnail or the page's og:image). */
  image?: string | null;
  /** AI study notes for the link (Pro). */
  aiNotes?: ResourceAiNotes | null;
  isFavorite: boolean;
  isRead: boolean;
  createdAt: string;
}

export interface TransactionItem {
  id: string;
  title: string;
  category:
    | "Salary"
    | "Food"
    | "Transport"
    | "Tech & Subscriptions"
    | "Rent"
    | "Health"
    | "Shopping"
    | "Other"
    | "General";
  amount: number;
  type: "expense" | "income";
  date: string;
  time: string;
  /** UPI, Online, Cash and Credit Card are offered; the rest are from older entries. */
  paymentMethod:
    | "UPI"
    | "Online"
    | "Cash"
    | "Credit Card"
    | "Apple Pay"
    | "PayPal"
    | "Bank Transfer";
  note?: string;
}

export interface FocusSession {
  id: string;
  durationMinutes: number;
  taskTitle?: string;
  category?: string;
  date?: string;
  completedAt?: string;
  mode?: string;
  tag?: string;
  timestamp?: string;
  notes?: string;
  completed?: boolean;
}

export interface DailyQuest {
  id: string;
  title: string;
  xp: number;
  completed: boolean;
  icon: string;
}

export interface DailyVelocityItem {
  day: string;
  date: string;
  focusHours: number;
  completedTasks: number;
  completedHabits: number;
  isPeak: boolean;
  heightPct: number;
}

export interface CategoryDistributionItem {
  tag: string;
  count: number;
  pct: number;
  color: string;
}

export interface ConsistencyScorecard {
  adherence: number;
  habitRate: number;
  flowStateTier: string;
}

export interface AnalyticsData {
  totalFocusHours: number;
  taskCompletionRate: number;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  totalHabits: number;
  weeklyAdherenceRate: number;
  habitCompletionRate: number;
  streak: number;
  streakStatus?: StreakStatus;
  xp: number;
  level: number;
  xpToNextLevel: number;
  peakDayName: string;
  optimalTimeWindow: string;
  optimalTimeDescription: string;
  velocityTier: string;
  dailyVelocity: DailyVelocityItem[];
  categoryDistribution?: CategoryDistributionItem[];
  consistencyScorecard?: ConsistencyScorecard;
}
export type StreakDayState =
  | "active"
  | "rest"
  | "repaired"
  | "missed"
  | "today"
  | "future";

export interface StreakStatus {
  current: number;
  brokenOn: string | null;
  streakIfRepaired: number | null;
  week: { date: string; dow: number; state: StreakDayState }[];
  activeDaysThisWeek: number;
  weekStart: string;
  todayIsRest: boolean;
  activeToday: boolean;
  restDays: number[];
  repairsLeft: number;
  repairsPerMonth: number;
  canRepair: boolean;
  weeklyGoalDays: number;
  weeklyBonusXp: number;
  weeklyBonusEarned: boolean;
  bonusJustEarned: boolean;
}

// ─── Friends ─────────────────────────────────────────────────────────────────

export type StatsVisibility = "public" | "private";

export interface PublicUser {
  id: number;
  name: string;
  username: string | null;
  avatar: string | null;
  /** Pro cosmetic ring around the avatar. */
  avatarFrame?: string;
}

/** Null when the friend keeps their stats private. */
export interface FriendStats {
  streak: number;
  xp: number;
  level: number;
  weekFocusMinutes: number;
  /** Set while they're in a focus session (ISO time it ends). */
  focusingUntil?: string | null;
}

export interface Friend extends PublicUser {
  since: string;
  stats: FriendStats | null;
}

export interface FriendRequest extends PublicUser {
  sentAt: string;
}

export interface FriendsData {
  friends: Friend[];
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
  blocked: PublicUser[];
}

export interface SocialProfile {
  username: string | null;
  inviteCode: string;
  statsVisibility: StatsVisibility;
  /** Friends who signed up through my invite link. */
  referralCount: number;
}

export type LeaderboardSort = "xp" | "streak" | "focus";

export interface LeaderboardEntry {
  rank: number;
  user: PublicUser;
  stats: FriendStats;
}

export interface LeaderboardPage {
  sort: LeaderboardSort;
  page: number;
  totalPages: number;
  total: number;
  items: LeaderboardEntry[];
  /** Null when your stats are private. */
  me: LeaderboardEntry | null;
}

// ─── Challenges ──────────────────────────────────────────────────────────────

export type ChallengeMetric = "focus_minutes" | "focus_sessions" | "tasks_done" | "habit_checkins" | "manual";
export type ChallengePhase = "upcoming" | "active" | "ended";

export interface ChallengeStanding {
  daysDone: number;
  totalValue: number;
  todayValue: number;
  streak: number;
}

export interface Challenge {
  id: number;
  title: string;
  description: string;
  emoji: string;
  metric: ChallengeMetric;
  metricLabel: string;
  dailyTarget: number;
  durationDays: number;
  startDate: string;
  endDate: string;
  phase: ChallengePhase;
  dayNumber: number;
  memberCount: number;
}

export interface ChallengeListItem extends Challenge {
  myStanding?: ChallengeStanding | null;
}

export interface ChallengeLists {
  joined: ChallengeListItem[];
  available: ChallengeListItem[];
}

export interface ChallengeRankRow {
  rank: number;
  user: PublicUser;
  standing: ChallengeStanding;
}

export interface ChallengeDetail extends Challenge {
  isMember: boolean;
  /** A Pro user's challenge with invited friends (not listed publicly). */
  isPrivate?: boolean;
  isOwner?: boolean;
  canCheckIn: boolean;
  leaderboard: ChallengeRankRow[];
  me: ChallengeRankRow | null;
}

export interface NewChallengeInput {
  title: string;
  description: string;
  emoji: string;
  metric: ChallengeMetric;
  dailyTarget: number;
  durationDays: number;
  startDate: string;
}

// ─── Achievements ────────────────────────────────────────────────────────────

export type AchievementRule =
  | "streak_days"
  | "focus_hours"
  | "tasks_completed"
  | "goals_finished"
  | "habit_checkins"
  | "challenges_completed";

export interface AchievementDefinition {
  id: number;
  key: string;
  title: string;
  description: string;
  emoji: string;
  rule: AchievementRule;
  threshold: number;
  xpReward: number;
  isActive: boolean;
  orderIndex: number;
  /** How special the badge is (affects how it looks). */
  rarity?: "common" | "rare" | "epic" | "legendary";
}

export interface MyAchievement extends AchievementDefinition {
  unit: string;
  unlockedAt: string | null;
  current: number;
  progress: number;
}

export interface MyAchievements {
  items: MyAchievement[];
  unlockedCount: number;
  total: number;
}

export type UnlockedBadge = Pick<AchievementDefinition, "id" | "title" | "description" | "emoji" | "xpReward">;

export interface AdminAchievement extends AchievementDefinition {
  unlockCount: number;
}

export type AchievementInput = Omit<AchievementDefinition, "id">;

// ─── Groups & focus together ─────────────────────────────────────────────────

export interface GroupSummary {
  id: number;
  name: string;
  emoji: string;
  weeklyGoalMinutes: number;
  isOwner: boolean;
  memberCount?: number;
  weekMinutes: number;
  weekProgress: number;
  streakWeeks: number;
}

export interface GroupMember extends PublicUser {
  isOwner: boolean;
  streak: number;
  weekMinutes: number;
}

export interface GroupFeedItem {
  kind: "focus" | "badge" | "joined";
  userId: number;
  minutes: number | null;
  title: string | null;
  emoji: string | null;
  at: string;
}

export interface GroupDetail extends GroupSummary {
  /** The signed-in user's id. */
  myId: number;
  members: GroupMember[];
  feed: GroupFeedItem[];
}

export interface FocusRoom {
  id: number;
  hostId: number;
  durationMinutes: number;
  endsAt: string;
}

export interface GroupLive {
  focusing: { userId: number; endsAt: string; roomId: number | null }[];
  room: FocusRoom | null;
}

export interface NewGroupInput {
  name: string;
  emoji: string;
  weeklyGoalMinutes: number;
  memberIds: number[];
}

// ─── Billing ─────────────────────────────────────────────────────────────────

export type PaidPlanId = "pro_monthly" | "pro_yearly";

export interface BillingConfig {
  enabled: boolean;
  plans: { id: PaidPlanId; name: string; price: number; period: "monthly" | "yearly" }[];
}

export interface BillingPayment {
  id: string;
  amount: number; // rupees
  status: string;
  method: string | null;
  createdAt: string;
}

export interface MyBilling {
  tier: string;
  planId: PaidPlanId | null;
  status: string | null;
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  payments: BillingPayment[];
}

export interface CheckoutSession {
  subscriptionId: string;
  keyId: string;
  planId: PaidPlanId;
  name: string;
  amount: number;
}

// ─── AI ──────────────────────────────────────────────────────────────────────

export type AiFeatureKey =
  | "task_breakdown"
  | "daily_planner"
  | "goal_roadmap"
  | "weekly_report"
  | "daily_briefing"
  | "habit_coach"
  | "habit_chat"
  | "finance_chat"
  | "resources_chat"
  | "journal_companion"
  | "finance_summary"
  | "task_reschedule"
  | "matrix_sort"
  | "note_assist"
  | "resource_summary"
  | "resources_organize"
  | "admin_test";

export interface AiCreditBalance {
  allowance: number;
  used: number;
  remaining: number;
  /** Free users: one-time trial credits. */
  isTrial: boolean;
  resetsAt: string | null;
}

export interface MyAi {
  available: boolean;
  credits: AiCreditBalance;
  features: { key: AiFeatureKey; label: string; credits: number; enabled: boolean }[];
  maxInputChars: number;
  consent: { journal: boolean; finance: boolean };
}

export interface AiConfig {
  enabled: boolean;
  models: { fast: string; smart: string; fallback: string };
  credits: { freeTrial: number; proMonthly: number };
  costs: Record<AiFeatureKey, number>;
  disabledFeatures: AiFeatureKey[];
  maxInputChars: number;
  pricing: { usdPerMillionInput: number; usdPerMillionOutput: number; inrPerUsd: number };
}

export interface AiUsageTotals {
  calls: number;
  failed: number;
  credits: number;
  inputTokens: number;
  outputTokens: number;
  costMicroUsd: number;
  costInr: number;
}

export interface AiStats {
  month: string;
  configured: boolean;
  enabled: boolean;
  totals: AiUsageTotals & { users: number; avgLatencyMs: number };
  paidUsers: number;
  creditsIssued: number;
  byFeature: (AiUsageTotals & { feature: AiFeatureKey; label: string; avgLatencyMs: number })[];
  byDay: (AiUsageTotals & { day: string })[];
  byModel: (AiUsageTotals & { model: string })[];
}

export interface AiUserUsage extends AiUsageTotals {
  userId: number;
  name: string;
  email: string;
  planTier: string;
  lastUsedAt: string;
}

export interface AiUserDetail {
  user: { id: number; name: string; email: string; planTier: string };
  balance: AiCreditBalance;
  recent: {
    id: number;
    feature: AiFeatureKey;
    model: string;
    status: "pending" | "success" | "failed";
    credits: number;
    inputTokens: number;
    outputTokens: number;
    latencyMs: number;
    error: string | null;
    createdAt: string;
  }[];
  grants: { id: number; credits: number; reason: string; createdAt: string }[];
}

export interface AiBreakdown {
  steps: { title: string; minutes: number }[];
  tip: string;
  creditsUsed: number;
  credits: AiCreditBalance;
}

export type PlanBlockType = "new_task" | "existing_task" | "break" | "commitment";

export interface PlanBlock {
  title: string;
  start: string;
  end: string;
  type: PlanBlockType;
  existingTaskId: number | null;
  existingTaskTitle: string | null;
  priority: PriorityLevel;
}

export interface DayPlan {
  date: string;
  summary: string;
  blocks: PlanBlock[];
  notScheduled: { title: string; reason: string }[];
  busy: { title: string; start: string; end: string }[];
  creditsUsed: number;
  credits: AiCreditBalance;
}

export type RoadmapTaskKind = "learn" | "practice" | "revision" | "checkpoint" | "final";

export interface GoalRoadmap {
  title: string;
  why: string;
  category: string;
  startDate: string;
  deadline: string;
  milestones: {
    title: string;
    dueDate: string;
    tasks: { title: string; dueDate: string; minutes: number; kind: RoadmapTaskKind; priority: PriorityLevel }[];
  }[];
  resources: { name: string; type: string }[];
  creditsUsed: number;
  credits: AiCreditBalance;
}

export interface WeeklyStats {
  from: string;
  to: string;
  streak: number;
  tasks: {
    planned: number;
    plannedDone: number;
    completionRate: number | null;
    doneThisWeek: number;
    donePrevWeek: number;
    overdueOpen: number;
    p1Planned: number;
    p1Done: number;
    oldestOverdue: string[];
  };
  focus: { minutes: number; prevMinutes: number; sessions: number; bestTime: string | null };
  days: { bestDay: string | null; quietDays: string[] };
  habits: { rate: number | null; prevRate: number | null; list: { title: string; due: number; done: number; rate: number | null }[] };
  goals: { title: string; deadline: string | null; tasksDoneThisWeek: number; tasksLeft: number; progress: number | null }[];
}

export interface WeeklyReport {
  headline: string;
  summary: string;
  wins: string[];
  watchOuts: string[];
  suggestions: { title: string; why: string }[];
}

export interface WeeklyReportData {
  stats: WeeklyStats;
  report: WeeklyReport | null;
  generatedAt: string | null;
  credits?: AiCreditBalance;
}

export interface DailyBriefing {
  date: string;
  hour: number;
  priorities: { id: number; title: string; priority: PriorityLevel; dueTime: string | null; overdue: boolean }[];
  openCount: number;
  overdueCount: number;
  events: { title: string; start: string; end: string }[];
  habits: { due: number; done: number; pending: string[] };
  bestTime: string | null;
  tip: string | null;
  tipLocked: boolean;
}

export type HabitCoachChange =
  | { type: "none"; reason: string }
  | { type: "make_smaller"; newTitle: string; reason: string }
  | { type: "change_days"; newDays: number[]; reason: string }
  | { type: "change_time"; newTime: string; reason: string }
  | { type: "add_reminder"; newTime: string; reason: string };

export interface HabitCoachStat {
  id: number;
  title: string;
  ageDays: number;
  ratePct: number | null;
  last14Pct: number | null;
  previous14Pct: number | null;
  weekdayPct: number | null;
  weekendPct: number | null;
  currentStreak: number;
}

export interface HabitCoachData {
  stats: { today: string; habits: HabitCoachStat[]; overall: { ratePct: number | null; morningPct: number | null; eveningPct: number | null } };
  coach: {
    summary: string;
    patterns: string[];
    habits: { habitId: number; verdict: "strong" | "steady" | "struggling" | "new"; insight: string; change: HabitCoachChange }[];
  } | null;
  credits?: AiCreditBalance;
}

export interface JournalInsight {
  summary: string;
  themes: { name: string; detail: string }[];
  moodNote: string;
  questions: string[];
  nextAction: { title: string; why: string };
  supportNote: string | null;
}

export interface JournalCompanionData {
  consent: boolean;
  range: 7 | 30;
  stats: { entries: number; avgRating: number | null; firstHalfAvg: number | null; secondHalfAvg: number | null; moods: { mood: string; count: number }[] };
  insight: JournalInsight | null;
  credits?: AiCreditBalance;
}

export interface FinanceMonthNumbers {
  month: string;
  isCurrentMonth: boolean;
  daysCounted: number;
  transactions: number;
  income: number;
  expense: number;
  net: number;
  savingsRatePct: number | null;
  lastMonth: { month: string; income: number; expense: number };
  dailyAvgSpend: number;
  weekendShareOfEverydaySpendPct: number | null;
  categories: { category: string; amount: number; pct: number | null; lastMonth: number }[];
  repeating: { title: string; count: number; total: number }[];
}

export interface FinanceSummaryData {
  consent: boolean;
  numbers: FinanceMonthNumbers;
  summary: { headline: string; summary: string; observations: string[]; ideas: { title: string; why: string }[] } | null;
  credits?: AiCreditBalance;
}

export interface InsightsMonth {
  month: string;
  focusMinutes: number;
  sessions: number;
  tasksDone: number;
  habitChecks: number;
  journalEntries: number;
}

export type Insights =
  | { locked: true }
  | {
      locked: false;
      months: InsightsMonth[];
      thisMonth: InsightsMonth;
      lastMonth: InsightsMonth;
      bestMonth: { month: string; focusMinutes: number } | null;
      byTag: { tag: string; minutes: number; pct: number }[];
      byWeekday: { day: string; minutes: number }[];
      byHour: { hour: number; minutes: number }[];
      allTime: { focusMinutes: number; sessions: number; since: string | null };
    };

export interface RescheduleProposal {
  today: string;
  days: string[];
  capacity: number;
  summary: string;
  moves: { taskId: number; title: string; priority: PriorityLevel; wasDue: string; action: "move" | "drop"; newDate: string | null; reason: string }[];
  credits: AiCreditBalance;
}

export type Quadrant = TaskItem["quadrant"];

export interface MatrixProposal {
  checked: number;
  changes: { taskId: number; title: string; from: { quadrant: Quadrant; priority: PriorityLevel }; to: { quadrant: Quadrant; priority: PriorityLevel }; reason: string }[];
  tip: string;
  credits: AiCreditBalance;
}

export interface NoteAssist {
  summary: string;
  keyPoints: string[];
  actionItems: string[];
  tags: string[];
  credits: AiCreditBalance;
}

export interface ResourceAiNotes {
  summary: string;
  keyPoints: string[];
  learningNotes: string[];
  readTimeMinutes: number | null;
  generatedAt: string;
  readTheLink: boolean;
}

export interface OrganizeProposal {
  checked: number;
  changes: { id: number; title: string; from: { category: string; tags: string[] }; to: { category: string; tags: string[] } }[];
  credits: AiCreditBalance;
}

export interface TemplateItem {
  title: string;
  priority: PriorityLevel;
  dayOffset: number;
  dueTime?: string;
  subtasks: string[];
}

export interface TaskTemplate {
  id: number;
  name: string;
  emoji: string;
  items: TemplateItem[];
  timesUsed: number;
}

export interface MoneyPlan {
  locked: false;
  month: string;
  dayOfMonth: number;
  daysInMonth: number;
  budgets: { category: string; monthlyLimit: number; spent: number; left: number; pct: number; projected: number; status: "ok" | "at_risk" | "over" }[];
  savings: { id: number; name: string; emoji: string; target: number; saved: number; pct: number; deadline: string | null; perMonthNeeded: number | null }[];
  categories: string[];
}

export interface RecurringMoney {
  locked: false;
  items: { id: number; title: string; amount: number; type: "expense" | "income"; category: string; dayOfMonth: number; active: boolean; lastPostedMonth: string | null }[];
  monthlyOut: number;
  monthlyIn: number;
}

export interface SpendingReport {
  locked: false;
  months: { month: string; expense: number; income: number; byCategory: { category: string; amount: number }[] }[];
  avgMonthlySpend: number | null;
}

export interface FocusReport {
  locked: false;
  weekStart: string;
  weekEnd: string;
  isThisWeek: boolean;
  totalMinutes: number;
  prevTotalMinutes: number;
  sessions: number;
  prevSessions: number;
  avgSessionMinutes: number;
  longestSessionMinutes: number;
  completionPct: number | null;
  distractions: { sessionsWithNotes: number; notes: number; pctOfSessions: number };
  focusDays: number;
  bestHour: number | null;
  byTag: { tag: string; minutes: number; pct: number }[];
  days: { date: string; day: string; minutes: number; sessions: number }[];
}

export interface LevelJourney {
  locked: false;
  months: { month: string; xp: number; activeDays: number; levelAtEnd: number }[];
  totalXp: number;
  level: number;
  levelStartXp: number;
  nextLevelXp: number;
  bestMonth: { month: string; xp: number } | null;
  consistencyThisMonthPct: number;
  levelsGainedThisYear: number;
}
