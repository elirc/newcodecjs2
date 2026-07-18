import type { Member, Role } from "./types";

export type Permission =
  | "payments.read"
  | "payments.write"
  | "customers.read"
  | "customers.write"
  | "api_keys.read"
  | "api_keys.create"
  | "api_keys.revoke"
  | "webhooks.manage"
  | "members.manage"
  | "billing.manage"
  | "org.delete";

const rolePermissions: Record<Role, Permission[]> = {
  owner: ["payments.read", "payments.write", "customers.read", "customers.write", "api_keys.read", "api_keys.create", "api_keys.revoke", "webhooks.manage", "members.manage", "billing.manage", "org.delete"],
  admin: ["payments.read", "payments.write", "customers.read", "customers.write", "api_keys.read", "api_keys.create", "api_keys.revoke", "webhooks.manage", "members.manage"],
  developer: ["payments.read", "payments.write", "customers.read", "customers.write", "api_keys.read"],
  viewer: ["payments.read", "customers.read", "api_keys.read"]
};

export function can(member: Member, permission: Permission): boolean {
  return rolePermissions[member.role].includes(permission);
}

export function requirePermission(member: Member, permission: Permission): void {
  if (!can(member, permission)) {
    throw new Error(`Missing permission: ${permission}`);
  }
}

