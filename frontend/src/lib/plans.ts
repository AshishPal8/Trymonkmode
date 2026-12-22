// Plans and prices, shared by the landing page, /pricing and (later) checkout.
// Prices are in rupees. The backend will hold its own copy for charging:
// the browser never decides what to charge.

export type PlanId = "free" | "pro_monthly" | "pro_yearly";

export interface PlanFeature {
  text: string;
  /** Not built yet: shown with a "Soon" tag. */
  soon?: boolean;
}

export interface Plan {
  id: PlanId;
  name: string;
  tagline: string;
  price: number;
  period: "forever" | "month" | "year";
  /** Shown under the price, e.g. "₹125 / month, billed yearly". */
  note?: string;
  highlight?: boolean;
  features: PlanFeature[];
}

export const PRO_MONTHLY_PRICE = 199;
export const PRO_YEARLY_PRICE = 1499;
/** 1 - 1499 / (199 × 12) ≈ 37% */
export const YEARLY_SAVING_PCT = Math.round((1 - PRO_YEARLY_PRICE / (PRO_MONTHLY_PRICE * 12)) * 100);

/**
 * Set NEXT_PUBLIC_PAYMENTS_LIVE=true (Vercel env) once Razorpay is live.
 * Until then the public pricing page says Pro is launching soon.
 */
export const PAYMENTS_LIVE = process.env.NEXT_PUBLIC_PAYMENTS_LIVE === "true";

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    tagline: "Everything you need to build a daily focus habit.",
    price: 0,
    period: "forever",
    features: [
      { text: "Tasks, calendar and priority matrix" },
      { text: "Up to 3 active goals and 5 habits" },
      { text: "Unlimited tasks, journal entries and notes, 3 repeating tasks" },
      { text: "Focus timer, stopwatch and 30 days of session history" },
      { text: "Streaks with rest days and 1 repair a month" },
      { text: "Friends, challenges, leaderboard and 1 group of your own" },
      { text: "Badges and XP, search tasks, goals and notes" },
      { text: "20 AI credits to try the AI features" },
    ],
  },
  {
    id: "pro_monthly",
    name: "Monk Pro",
    tagline: "For serious builders who want more from every hour.",
    price: PRO_MONTHLY_PRICE,
    period: "month",
    note: "Cancel anytime",
    highlight: true,
    features: [
      { text: "Everything in Free" },
      { text: "300 AI credits every month" },
      { text: "AI day planner, task breakdown, goal roadmaps and smart reschedule" },
      { text: "AI weekly review, daily tip, habit coach, journal and money summaries" },
      { text: "AI note summaries and study notes for saved links" },
      { text: "Unlimited goals, habits and repeating tasks" },
      { text: "Task dependencies and calendar time-blocking" },
      { text: "Templates and routines, weekly focus goals, custom timer breaks" },
      { text: "Challenge your friends, create up to 10 groups" },
      { text: "Budgets, savings goals, repeating expenses and spending reports" },
      { text: "12-month insights, weekly focus reports, level trends, search everything" },
      { text: "Google Calendar sync and full data export" },
      { text: "8 colour themes and avatar frames" },
      { text: "3 streak repairs a month" },
    ],
  },
  {
    id: "pro_yearly",
    name: "Monk Pro Yearly",
    tagline: "All of Pro, for a full year of deep work.",
    price: PRO_YEARLY_PRICE,
    period: "year",
    note: `₹${Math.round(PRO_YEARLY_PRICE / 12)} / month · save ${YEARLY_SAVING_PCT}%`,
    features: [
      { text: "Everything in Monk Pro" },
      { text: `Save ${YEARLY_SAVING_PCT}% compared to monthly` },
      { text: "Early access to new features" },
    ],
  },
];

/** "₹1,499" */
export const formatRupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;
