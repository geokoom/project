"use server";

import { eq } from "drizzle-orm";
import { db, portfolios } from "@/lib/db";
import { verifySession } from "@/lib/dal";
import type { ConfirmedPortfolio } from "@/lib/portfolio";

export async function getPortfolio(): Promise<ConfirmedPortfolio | null> {
  const { userId } = await verifySession();
  const rows = await db.select().from(portfolios).where(eq(portfolios.userId, userId)).limit(1);
  const row = rows[0];
  if (!row) return null;

  return {
    method: row.method,
    weights: row.weights,
    initialAmount: row.initialAmount,
    confirmedAt: row.confirmedAt.toISOString(),
    holdings: row.holdings,
    lastRebalancedAt: row.lastRebalancedAt ? row.lastRebalancedAt.toISOString() : undefined,
  };
}

export async function savePortfolio(portfolio: ConfirmedPortfolio): Promise<void> {
  const { userId } = await verifySession();
  const values = {
    method: portfolio.method,
    weights: portfolio.weights,
    initialAmount: portfolio.initialAmount,
    confirmedAt: new Date(portfolio.confirmedAt),
    holdings: portfolio.holdings,
    lastRebalancedAt: portfolio.lastRebalancedAt ? new Date(portfolio.lastRebalancedAt) : null,
    updatedAt: new Date(),
  };

  await db
    .insert(portfolios)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: portfolios.userId, set: values });
}
