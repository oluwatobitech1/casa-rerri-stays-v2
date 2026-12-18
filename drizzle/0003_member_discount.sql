ALTER TABLE "bookings" ADD COLUMN "discount_percent" numeric(5, 2) DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "discount" numeric(14, 2) DEFAULT 0 NOT NULL;