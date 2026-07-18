import type { Member, WorkspaceRole } from "./types";

export type PlanrPermission =
  | "issues.read"
  | "issues.write"
  | "issues.bulk_update"
  | "views.share"
  | "automation.manage"
  | "workspace.admin";

const permissionsByRole: Record<WorkspaceRole, PlanrPermission[]> = {
  owner: ["issues.read", "issues.write", "issues.bulk_update", "views.share", "automation.manage", "workspace.admin"],
  admin: ["issues.read", "issues.write", "issues.bulk_update", "views.share", "automation.manage"],
  member: ["issues.read", "issues.write", "issues.bulk_update"],
  guest: ["issues.read"]
};

export function can(member: Member, permission: PlanrPermission): boolean {
  return permissionsByRole[member.role].includes(permission);
}

export function requireWorkspacePermission(member: Member, workspaceId: string, permission: PlanrPermission): void {
  if (member.workspaceId !== workspaceId) {
    throw new Error("Member is not part of this workspace");
  }

  if (!can(member, permission)) {
    throw new Error(`Missing permission: ${permission}`);
  }
}

