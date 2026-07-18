import type { Page, Permission } from "./types";

const rank = {
  can_view: 1,
  can_comment: 2,
  can_edit: 3,
  full_access: 4
};

export function canAccessPage(input: {
  pages: Page[];
  permissions: Permission[];
  pageId: string;
  userId: string;
  workspaceId: string;
  required: Permission["level"];
}): boolean {
  const effective = resolvePermission(input);
  return effective ? rank[effective.level] >= rank[input.required] : false;
}

export function resolvePermission(input: {
  pages: Page[];
  permissions: Permission[];
  pageId: string;
  userId: string;
  workspaceId: string;
}): Permission | null {
  let cursor: string | null = input.pageId;
  while (cursor) {
    const page = input.pages.find((candidate) => candidate.id === cursor);
    if (!page) return null;

    const direct = input.permissions.find(
      (permission) =>
        permission.pageId === cursor &&
        ((permission.granteeType === "user" && permission.granteeId === input.userId) ||
          (permission.granteeType === "workspace" && permission.granteeId === input.workspaceId) ||
          permission.granteeType === "public")
    );

    if (direct) return direct;
    cursor = page.parentPageId;
  }

  return null;
}

