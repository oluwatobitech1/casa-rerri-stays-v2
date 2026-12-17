import "server-only";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { env } from "../config/server-env";
import { db, schema } from "../db/client";
import { sendEmail } from "../email/send";
import { templates } from "../email/templates";
import { randomToken, sha256 } from "../security/crypto";
import { hashPassword, passwordProblem, verifyPassword } from "./password";
import { createSession, destroyAllSessions } from "./session";

export class AuthError extends Error {}

let dummy: Promise<string> | null = null;
const dummyHash = () => (dummy ??= hashPassword(randomToken()));

const findByEmail = (email: string) => db.query.users.findFirst({ where: sql`lower(${schema.users.email}) = ${email.trim().toLowerCase()}` });

async function issueToken(userId: string, type: "verify_email" | "reset_password", ttlMinutes: number) {
  const token = randomToken();
  await db.update(schema.authTokens).set({ usedAt: new Date() }).where(and(eq(schema.authTokens.userId, userId), eq(schema.authTokens.type, type), isNull(schema.authTokens.usedAt)));
  await db.insert(schema.authTokens).values({ userId, type, tokenHash: sha256(token), expiresAt: new Date(Date.now() + ttlMinutes * 60_000) });
  return token;
}

async function consumeToken(token: string, type: "verify_email" | "reset_password") {
  const [row] = await db
    .update(schema.authTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(schema.authTokens.tokenHash, sha256(token)), eq(schema.authTokens.type, type), isNull(schema.authTokens.usedAt), gt(schema.authTokens.expiresAt, new Date())))
    .returning();
  return row ?? null;
}

export interface RegisterInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  nationality: string;
  password: string;
  consent: boolean;
}

export async function register(i: RegisterInput) {
  const email = i.email.trim().toLowerCase();
  if (!i.consent) throw new AuthError("Please accept the privacy policy to create an account.");
  const p = passwordProblem(i.password);
  if (p) throw new AuthError(p);
  if (await findByEmail(email)) throw new AuthError("An account with this email already exists. Sign in or reset your password.");
  const [u] = await db
    .insert(schema.users)
    .values({ email, passwordHash: await hashPassword(i.password), firstName: i.firstName.trim(), lastName: i.lastName.trim(), phone: i.phone.trim() || null, nationality: i.nationality || null, consentAt: new Date() })
    .returning();
  await sendVerification(u!.id, u!.email, u!.firstName);
  await createSession(u!.id, u!.role);
  return u!;
}

export async function sendVerification(userId: string, email: string, name: string) {
  const token = await issueToken(userId, "verify_email", 24 * 60);
  await sendEmail(email, "verifyEmail", templates.verifyEmail({ name, url: `${env().NEXT_PUBLIC_SITE_URL}/verify-email?token=${token}` }));
}

/** Verifies the email and attaches earlier guest bookings made with it (FR-7.6). */
export async function verifyEmail(token: string) {
  const t = await consumeToken(token, "verify_email");
  if (!t) return null;
  const [u] = await db.update(schema.users).set({ emailVerifiedAt: new Date(), updatedAt: new Date() }).where(eq(schema.users.id, t.userId)).returning();
  if (u) await db.update(schema.bookings).set({ userId: u.id }).where(and(isNull(schema.bookings.userId), sql`lower(${schema.bookings.guestEmail}) = ${u.email.toLowerCase()}`));
  return u ?? null;
}

export async function login(email: string, password: string) {
  const u = await findByEmail(email);
  // verify against a real dummy hash when the user doesn't exist, so timing doesn't reveal accounts
  const ok = await verifyPassword(u?.passwordHash ?? (await dummyHash()), password);
  if (!u || !ok || u.disabledAt) throw new AuthError("Email or password is incorrect.");
  await createSession(u.id, u.role);
  return u;
}

export async function requestPasswordReset(email: string) {
  const u = await findByEmail(email);
  if (!u || u.disabledAt) return; // same response either way
  const token = await issueToken(u.id, "reset_password", 30);
  await sendEmail(u.email, "resetPassword", templates.resetPassword({ name: u.firstName, url: `${env().NEXT_PUBLIC_SITE_URL}/reset-password?token=${token}` }));
}

export async function resetPassword(token: string, password: string) {
  const p = passwordProblem(password);
  if (p) throw new AuthError(p);
  const t = await consumeToken(token, "reset_password");
  if (!t) throw new AuthError("This reset link has expired or was already used. Request a new one.");
  await db.update(schema.users).set({ passwordHash: await hashPassword(password), updatedAt: new Date() }).where(eq(schema.users.id, t.userId));
  await destroyAllSessions(t.userId);
}

export async function changePassword(userId: string, current: string, next: string) {
  const u = await db.query.users.findFirst({ where: eq(schema.users.id, userId) });
  if (!u || !(await verifyPassword(u.passwordHash, current))) throw new AuthError("Your current password is incorrect.");
  const p = passwordProblem(next);
  if (p) throw new AuthError(p);
  await db.update(schema.users).set({ passwordHash: await hashPassword(next), updatedAt: new Date() }).where(eq(schema.users.id, userId));
  await destroyAllSessions(userId);
  await createSession(userId, u.role);
}
