import type { Block, Database, DatabaseEntry, Page, Permission, Workspace } from "../domain/types";

export const workspace: Workspace = { id: "wrk_blockr", name: "Product Wiki", slug: "product-wiki", icon: "book" };

export const pages: Page[] = [
  { id: "pg_home", workspaceId: workspace.id, parentPageId: null, title: "Home", icon: "house", coverImageUrl: null, createdBy: "usr_1", lastEditedBy: "usr_1", lastEditedAt: "2026-07-01T12:00:00.000Z", isTemplate: false, archivedAt: null, sortOrder: 1000 },
  { id: "pg_roadmap", workspaceId: workspace.id, parentPageId: "pg_home", title: "Roadmap", icon: "map", coverImageUrl: null, createdBy: "usr_1", lastEditedBy: "usr_1", lastEditedAt: "2026-07-01T12:00:00.000Z", isTemplate: false, archivedAt: null, sortOrder: 1000 }
];

export const blocks: Block[] = [
  { id: "blk_1", pageId: "pg_home", parentBlockId: null, type: "heading_1", content: { text: "Team home" }, sortOrder: 1000 },
  { id: "blk_2", pageId: "pg_home", parentBlockId: null, type: "todo", content: { text: "Write launch notes", checked: false }, sortOrder: 2000 }
];

export const database: Database = {
  id: "db_tasks",
  pageId: "pg_roadmap",
  properties: [
    { name: "Status", type: "select", options: ["Todo", "Doing", "Done"] },
    { name: "Priority", type: "select", options: ["P0", "P1", "P2"] },
    { name: "Due Date", type: "date" }
  ]
};

export const entries: DatabaseEntry[] = [
  { id: "entry_1", databaseId: database.id, pageId: "pg_task_1", propertyValues: { Status: "Doing", Priority: "P1", "Due Date": "2026-07-20" } }
];

export const permissions: Permission[] = [
  { id: "perm_workspace", pageId: "pg_home", granteeType: "workspace", granteeId: workspace.id, level: "can_edit" }
];

