// What a signed-in user sees about AI: their credits, feature costs, consent.

import { eq } from "drizzle-orm";
import { db } from "../../config/db.js";
import { userSettings } from "../../db/schema.js";
import { AI_FEATURES, AI_FEATURE_KEYS, getAiConfig } from "./ai.config.js";
import { getCreditBalance } from "./ai.credits.js";
import { isAiConfigured } from "./provider/gemini.js";
import { deleteJournalInsights } from "./features/journalCompanion.js";
import { deleteFinanceSummaries } from "./features/financeSummary.js";

export async function getMyAiService(userId: number, planTier: string) {
  const [config, credits, [consent]] = await Promise.all([
    getAiConfig(),
    getCreditBalance(userId, planTier),
    db
      .select({ journal: userSettings.aiJournalConsent, finance: userSettings.aiFinanceConsent })
      .from(userSettings)
      .where(eq(userSettings.userId, userId))
      .limit(1),
  ]);
  const available = isAiConfigured() && config.enabled;
  return {
    available,
    credits,
    features: AI_FEATURE_KEYS.filter((k) => k !== "admin_test").map((key) => ({
      key,
      label: AI_FEATURES[key].label,
      credits: config.costs[key],
      enabled: available && !config.disabledFeatures.includes(key),
    })),
    maxInputChars: config.maxInputChars,
    consent: { journal: consent?.journal ?? false, finance: consent?.finance ?? false },
  };
}

export async function setAiConsentService(userId: number, input: { journal?: boolean; finance?: boolean }) {
  const set = {
    ...(input.journal !== undefined ? { aiJournalConsent: input.journal } : {}),
    ...(input.finance !== undefined ? { aiFinanceConsent: input.finance } : {}),
  };
  if (Object.keys(set).length) {
    await db
      .insert(userSettings)
      .values({ userId, ...set })
      .onConflictDoUpdate({ target: userSettings.userId, set: { ...set, updatedAt: new Date() } });
  }
  // Switching journal access off also deletes what AI made from it.
  if (input.journal === false) await deleteJournalInsights(userId);
  if (input.finance === false) await deleteFinanceSummaries(userId);
  const [row] = await db
    .select({ journal: userSettings.aiJournalConsent, finance: userSettings.aiFinanceConsent })
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);
  return { journal: row?.journal ?? false, finance: row?.finance ?? false };
}
