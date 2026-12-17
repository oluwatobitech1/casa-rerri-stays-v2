/** Role-based access for staff (FR-11.1). Customers have no admin permissions. */
export type Role = "customer" | "super_admin" | "operations" | "finance" | "support";
export const STAFF_ROLES: Role[] = ["super_admin", "operations", "finance", "support"];

export type Permission =
  | "dashboard.view"
  | "bookings.view"
  | "bookings.operate" // retry supplier, mark confirmed, cancel
  | "bookings.note"
  | "cancellations.decide"
  | "refunds.approve"
  | "payments.view"
  | "reconciliation.view"
  | "properties.manage"
  | "partners.review"
  | "revenue.manage" // markups, service charge, FX, gateways
  | "content.manage" // featured hotels/destinations, business contacts
  | "tickets.manage"
  | "emails.view"
  | "staff.manage"
  | "audit.view";

const ALL: Permission[] = [
  "dashboard.view", "bookings.view", "bookings.operate", "bookings.note", "cancellations.decide", "refunds.approve", "payments.view",
  "reconciliation.view", "properties.manage", "partners.review", "revenue.manage", "content.manage", "tickets.manage", "emails.view",
  "staff.manage", "audit.view",
];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  customer: [],
  super_admin: ALL,
  operations: ["dashboard.view", "bookings.view", "bookings.operate", "bookings.note", "cancellations.decide", "properties.manage", "partners.review", "content.manage", "tickets.manage", "emails.view"],
  finance: ["dashboard.view", "bookings.view", "bookings.note", "cancellations.decide", "refunds.approve", "payments.view", "reconciliation.view", "revenue.manage", "emails.view"],
  support: ["dashboard.view", "bookings.view", "bookings.note", "tickets.manage", "emails.view"],
};

export const can = (role: Role | undefined | null, p: Permission) => !!role && ROLE_PERMISSIONS[role].includes(p);

export const ROLE_LABELS: Record<Role, string> = {
  customer: "Customer",
  super_admin: "Super admin",
  operations: "Operations",
  finance: "Finance",
  support: "Support",
};
