CREATE TYPE "public"."alert_frequency" AS ENUM('daily', 'weekly');--> statement-breakpoint
CREATE TYPE "public"."rebalancing_alert_status" AS ENUM('watch', 'action');--> statement-breakpoint
CREATE TYPE "public"."threshold_method" AS ENUM('absolute', 'relative');--> statement-breakpoint
CREATE TYPE "public"."threshold_scope" AS ENUM('perClass', 'portfolio');--> statement-breakpoint
CREATE TABLE "push_subscriptions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"user_agent" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"last_seen_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "push_subscriptions_endpoint_unique" UNIQUE("endpoint")
);
--> statement-breakpoint
CREATE TABLE "rebalancing_alerts" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"status" "rebalancing_alert_status" NOT NULL,
	"max_abs_deviation_pct" double precision NOT NULL,
	"deviations" jsonb NOT NULL,
	"email_sent" boolean DEFAULT false NOT NULL,
	"push_sent" boolean DEFAULT false NOT NULL,
	"error_message" text,
	"triggered_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rebalancing_settings" (
	"user_id" integer PRIMARY KEY NOT NULL,
	"method" "threshold_method" DEFAULT 'absolute' NOT NULL,
	"threshold" double precision DEFAULT 5 NOT NULL,
	"scope" "threshold_scope" DEFAULT 'perClass' NOT NULL,
	"alert_frequency" "alert_frequency" DEFAULT 'weekly' NOT NULL,
	"alert_email" boolean DEFAULT true NOT NULL,
	"alert_push" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rebalancing_alerts" ADD CONSTRAINT "rebalancing_alerts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rebalancing_settings" ADD CONSTRAINT "rebalancing_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rebalancing_alerts_user_triggered_idx" ON "rebalancing_alerts" USING btree ("user_id","triggered_at");
