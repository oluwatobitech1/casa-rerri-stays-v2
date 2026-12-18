import "server-only";
import { z } from "zod";

/**
 * Server-only configuration, validated once. Secrets never use the
 * NEXT_PUBLIC_ prefix, so they cannot be bundled into browser code.
 */
const schema = z.object({
  DATABASE_URL: z.string().min(1),
  APP_SECRET: z.string().min(32, "APP_SECRET must be at least 32 characters"),
  DATA_ENCRYPTION_KEY: z.string().regex(/^[0-9a-f]{64}$/i, "DATA_ENCRYPTION_KEY must be 64 hex characters (32 bytes)"),
  CRON_SECRET: z.string().min(8),
  NEXT_PUBLIC_SITE_URL: z.string().url(),
  NEXT_PUBLIC_APP_ENV: z.enum(["local", "staging", "production"]).default("local"),

  PAYSTACK_SECRET_KEY: z.string().optional(),
  PAYSTACK_API_BASE: z.string().url().default("https://api.paystack.co"),
  FLUTTERWAVE_SECRET_KEY: z.string().optional(),
  FLUTTERWAVE_SECRET_HASH: z.string().optional(),
  FLUTTERWAVE_API_BASE: z.string().url().default("https://api.flutterwave.com"),

  HOTELBEDS_API_KEY: z.string().optional(),
  HOTELBEDS_SECRET: z.string().optional(),
  HOTELBEDS_API_BASE: z.string().url().default("https://api.test.hotelbeds.com"),
  RATEHAWK_KEY_ID: z.string().optional(),
  RATEHAWK_API_KEY: z.string().optional(),
  RATEHAWK_API_BASE: z.string().url().default("https://api.worldota.net"),
  TBO_USERNAME: z.string().optional(),
  TBO_PASSWORD: z.string().optional(),
  TBO_API_BASE: z.string().url().default("http://api.tbotechnology.in/TBOHolidays_HotelAPI"),
  MOCK_SUPPLIER_ENABLED: z.enum(["true", "false"]).default("false"),

  EMAIL_PROVIDER: z.enum(["resend", "postmark", "none"]).default("none"),
  EMAIL_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("Casa Rerri Stays <bookings@example.invalid>"),
  ADMIN_ALERT_EMAIL: z.string().optional(),

  /** Optional: enables AI answers in the help chat (Anthropic Claude API). Without it the chat gives instant FAQ answers only. */
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODEL: z.string().default("claude-haiku-5-5"),

  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
});

export type ServerEnv = z.infer<typeof schema>;

let cached: ServerEnv | undefined;
export function env(): ServerEnv {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error("Invalid server environment:\n" + parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n"));
  }
  if (parsed.data.NEXT_PUBLIC_APP_ENV === "production") {
    if (/dev-only|change-me/.test(parsed.data.APP_SECRET) || /^0+$/.test(parsed.data.DATA_ENCRYPTION_KEY))
      throw new Error("Production is using development secrets. Set APP_SECRET and DATA_ENCRYPTION_KEY.");
  }
  cached = parsed.data;
  return cached;
}

/** Test keys only: sk_test_… (Paystack), FLWSECK_TEST-… (Flutterwave). */
export function paymentMode(): { paystack: "live" | "test" | "missing"; flutterwave: "live" | "test" | "missing" } {
  const e = env();
  const ps = e.PAYSTACK_SECRET_KEY;
  const fw = e.FLUTTERWAVE_SECRET_KEY;
  return {
    paystack: !ps ? "missing" : ps.startsWith("sk_test_") ? "test" : "live",
    flutterwave: !fw ? "missing" : fw.startsWith("FLWSECK_TEST") ? "test" : "live",
  };
}

/** For tests only. */
export function resetEnvCache() {
  cached = undefined;
}
