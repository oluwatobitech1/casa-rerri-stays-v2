import "server-only";
import { and, eq, gt } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db, schema } from "../db/client";
import { randomToken, sha256 } from "../security/crypto";
import { can, STAFF_ROLES, type Permission, type Role } from "./permissions";

const COOKIE = "crs_session";
const TTL_DAYS = 14;
const STAFF_TTL_HOURS = 12;

export interface SessionUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  emailVerified: boolean;
  phone: string | null;
  nationality: string | null;
  preferredCurrency: "NGN" | "USD";
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
}

export async function createSession(userId: string, role: Role) {
  const token = randomToken();
  const staff = STAFF_ROLES.includes(role);
  const expires = new Date(Date.now() + (staff ? STAFF_TTL_HOURS * 3600_000 : TTL_DAYS * 86400_000));
  const h = await headers();
  await db.insert(schema.sessions).values({
    id: sha256(token),
    userId,
    expiresAt: expires,
    ip: await clientIp(),
    userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
  });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.id, sha256(token)));
  jar.delete(COOKIE);
}

export async function destroyAllSessions(userId: string) {
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
}

export async function currentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const rows = await db
    .select({ u: schema.users })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.id, sha256(token)), gt(schema.sessions.expiresAt, new Date())))
    .limit(1);
  const u = rows[0]?.u;
  if (!u || u.disabledAt) return null;
  return {
    id: u.id,
    email: u.email,
    firstName: u.firstName,
    lastName: u.lastName,
    role: u.role,
    emailVerified: !!u.emailVerifiedAt,
    phone: u.phone,
    nationality: u.nationality,
    preferredCurrency: u.preferredCurrency,
  };
}

export async function requireUser(next = "/my-bookings"): Promise<SessionUser> {
  const u = await currentUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  return u;
}

export async function requireStaff(permission: Permission): Promise<SessionUser> {
  const u = await currentUser();
  if (!u) redirect(`/login?next=${encodeURIComponent("/admin")}`);
  // A guest account can't see any admin page: send it outside /admin, or the redirect below would loop.
  if (!STAFF_ROLES.includes(u.role)) redirect("/staff-only");
  if (!can(u.role, permission)) redirect("/admin?denied=1");
  return u;
}

/** For server actions: returns the user or throws (never redirects silently). */
export async function assertStaff(permission: Permission): Promise<SessionUser> {
  const u = await currentUser();
  if (!u || !can(u.role, permission)) throw new Error("Not allowed");
  return u;
}
