export type ID = string;

export interface Workspace {
  id: ID;
  name: string;
  slug: string;
  icon: string;
}

export interface Page {
  id: ID;
  workspaceId: ID;
  parentPageId: ID | null;
  title: string;
  icon: string | null;
  coverImageUrl: string | null;
  createdBy: ID;
  lastEditedBy: ID;
  lastEditedAt: string;
  isTemplate: boolean;
  archivedAt: string | null;
  sortOrder: number;
}

export type BlockType =
  | "text"
  | "heading_1"
  | "heading_2"
  | "heading_3"
  | "bulleted_list"
  | "numbered_list"
  | "todo"
  | "toggle"
  | "quote"
  | "callout"
  | "divider"
  | "image"
  | "code"
  | "table"
  | "column_layout";

export interface RichTextSpan {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  code?: boolean;
  link?: string;
  color?: string;
}

export interface Block {
  id: ID;
  pageId: ID;
  parentBlockId: ID | null;
  type: BlockType;
  content: Record<string, unknown>;
  sortOrder: number;
}

export interface Database {
  id: ID;
  pageId: ID;
  properties: DatabaseProperty[];
}

export interface DatabaseProperty {
  name: string;
  type: "text" | "select" | "person" | "date" | "number" | "checkbox";
  options?: string[];
}

export interface DatabaseEntry {
  id: ID;
  databaseId: ID;
  pageId: ID;
  propertyValues: Record<string, unknown>;
}

export interface Permission {
  id: ID;
  pageId: ID;
  granteeType: "user" | "workspace" | "public";
  granteeId: ID | null;
  level: "full_access" | "can_edit" | "can_comment" | "can_view";
}

