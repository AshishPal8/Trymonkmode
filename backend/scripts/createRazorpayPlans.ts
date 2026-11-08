// Creates the two Pro plans in your Razorpay account (test or live, whichever
// keys are in .env) and prints the plan ids to paste into .env.
//
//   bun run billing:create-plans
//
// Run it once per account (test keys once, live keys once).

import { env } from "../src/config/env.js";
import { razorpay } from "../src/utils/razorpay.js";
import { PAID_PLANS } from "../src/modules/billing/billing.plans.js";

if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
  console.error("Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to backend/.env first.");
  process.exit(1);
}

const mode = env.RAZORPAY_KEY_ID.startsWith("rzp_live_") ? "LIVE" : "TEST";
console.log(`Creating plans in your Razorpay ${mode} account…\n`);

const monthly = await razorpay.createPlan("monthly", PAID_PLANS.pro_monthly.name, PAID_PLANS.pro_monthly.pricePaise);
const yearly = await razorpay.createPlan("yearly", PAID_PLANS.pro_yearly.name, PAID_PLANS.pro_yearly.pricePaise);

console.log("Done. Add these to backend/.env:\n");
console.log(`RAZORPAY_PLAN_PRO_MONTHLY=${monthly.id}`);
console.log(`RAZORPAY_PLAN_PRO_YEARLY=${yearly.id}`);
