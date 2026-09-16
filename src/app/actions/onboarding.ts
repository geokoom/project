"use server";

import { eq } from "drizzle-orm";
import { db, onboardingProfiles } from "@/lib/db";
import { verifySession } from "@/lib/dal";
import type { OnboardingProfile } from "@/lib/onboarding";

export async function getOnboardingProfile(): Promise<OnboardingProfile | null> {
  const { userId } = await verifySession();
  const rows = await db
    .select()
    .from(onboardingProfiles)
    .where(eq(onboardingProfiles.userId, userId))
    .limit(1);
  const row = rows[0];
  if (!row) return null;

  return {
    riskScore: row.riskScore,
    targetReturn: row.targetReturn,
    investmentHorizon: row.investmentHorizon,
    initialAmount: row.initialAmount,
    hasMonthlyContribution: row.hasMonthlyContribution,
    monthlyAmount: row.monthlyAmount,
  };
}

export async function saveOnboardingProfile(profile: OnboardingProfile): Promise<void> {
  const { userId } = await verifySession();
  await db
    .insert(onboardingProfiles)
    .values({ userId, ...profile, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: onboardingProfiles.userId,
      set: { ...profile, updatedAt: new Date() },
    });
}
