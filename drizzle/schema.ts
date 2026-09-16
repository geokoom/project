import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";
import type { AllocationWeights, AssetClass } from "../src/lib/recommendation";
import type { Holding } from "../src/lib/portfolio";

export const optimizationMethodEnum = pgEnum("optimization_method", [
  "meanVariance",
  "minVariance",
  "riskParity",
]);

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  fullName: text("full_name").notNull(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const onboardingProfiles = pgTable("onboarding_profiles", {
  userId: integer("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  riskScore: integer("risk_score").notNull(),
  targetReturn: doublePrecision("target_return").notNull(),
  investmentHorizon: integer("investment_horizon").notNull(),
  initialAmount: integer("initial_amount").notNull(),
  hasMonthlyContribution: boolean("has_monthly_contribution").notNull().default(false),
  monthlyAmount: integer("monthly_amount").notNull().default(0),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const portfolios = pgTable("portfolios", {
  userId: integer("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  method: optimizationMethodEnum("method").notNull(),
  weights: jsonb("weights").notNull().$type<AllocationWeights>(),
  initialAmount: integer("initial_amount").notNull(),
  confirmedAt: timestamp("confirmed_at").notNull(),
  holdings: jsonb("holdings").notNull().$type<Record<AssetClass, Holding[]>>(),
  lastRebalancedAt: timestamp("last_rebalanced_at"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const thresholdMethodEnum = pgEnum("threshold_method", ["absolute", "relative"]);
export const thresholdScopeEnum = pgEnum("threshold_scope", ["perClass", "portfolio"]);
export const alertFrequencyEnum = pgEnum("alert_frequency", ["daily", "weekly"]);
export const rebalancingAlertStatusEnum = pgEnum("rebalancing_alert_status", ["watch", "action"]);

export const rebalancingSettings = pgTable("rebalancing_settings", {
  userId: integer("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  method: thresholdMethodEnum("method").notNull().default("absolute"),
  threshold: doublePrecision("threshold").notNull().default(5),
  scope: thresholdScopeEnum("scope").notNull().default("perClass"),
  alertFrequency: alertFrequencyEnum("alert_frequency").notNull().default("weekly"),
  alertEmail: boolean("alert_email").notNull().default(true),
  alertPush: boolean("alert_push").notNull().default(false),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const pushSubscriptions = pgTable("push_subscriptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  lastSeenAt: timestamp("last_seen_at").notNull().defaultNow(),
});

export const rebalancingAlerts = pgTable(
  "rebalancing_alerts",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: rebalancingAlertStatusEnum("status").notNull(),
    maxAbsDeviationPct: doublePrecision("max_abs_deviation_pct").notNull(),
    deviations: jsonb("deviations").notNull().$type<Record<AssetClass, number>>(),
    emailSent: boolean("email_sent").notNull().default(false),
    pushSent: boolean("push_sent").notNull().default(false),
    errorMessage: text("error_message"),
    triggeredAt: timestamp("triggered_at").notNull().defaultNow(),
  },
  (table) => [index("rebalancing_alerts_user_triggered_idx").on(table.userId, table.triggeredAt)]
);
