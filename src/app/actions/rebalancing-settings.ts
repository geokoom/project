"use server";

import { eq } from "drizzle-orm";
import { db, rebalancingSettings } from "@/lib/db";
import { verifySession } from "@/lib/dal";
import { DEFAULT_REBALANCING_SETTINGS, type RebalancingSettings } from "@/lib/rebalancing";

export async function getRebalancingSettings(): Promise<RebalancingSettings> {
  const { userId } = await verifySession();
  const rows = await db
    .select()
    .from(rebalancingSettings)
    .where(eq(rebalancingSettings.userId, userId))
    .limit(1);
  const row = rows[0];
  if (!row) return DEFAULT_REBALANCING_SETTINGS;

  return {
    method: row.method,
    threshold: row.threshold,
    scope: row.scope,
    alertFrequency: row.alertFrequency,
    alertEmail: row.alertEmail,
    alertPush: row.alertPush,
  };
}

export async function saveRebalancingSettings(settings: RebalancingSettings): Promise<void> {
  const { userId } = await verifySession();
  const values = { ...settings, updatedAt: new Date() };

  await db
    .insert(rebalancingSettings)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: rebalancingSettings.userId, set: values });
}
