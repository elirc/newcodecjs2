import { z } from "zod";
import { buildBlockTree, midpoint, wouldCreatePageCycle } from "../domain/blockTree";
import { canAccessPage } from "../domain/permissions";
import type { Block, Page, Permission } from "../domain/types";

const createBlockSchema = z.object({
  pageId: z.string(),
  parentBlockId: z.string().nullable(),
  type: z.string(),
  content: z.record(z.unknown()),
  afterBlockId: z.string().nullable()
});

export interface BlockrStore {
  pages: Page[];
  blocks: Block[];
  permissions: Permission[];
}

export function getPageRoute(store: BlockrStore, input: { pageId: string; userId: string; workspaceId: string }) {
  if (!canAccessPage({ ...input, pages: store.pages, permissions: store.permissions, required: "can_view" })) {
    throw new Error("Forbidden");
  }

  const page = store.pages.find((candidate) => candidate.id === input.pageId);
  if (!page) throw new Error("Page not found");
  return {
    page,
    blocks: buildBlockTree(store.blocks.filter((block) => block.pageId === page.id))
  };
}

export function createBlockRoute(store: BlockrStore, body: unknown): Block {
  const input = createBlockSchema.parse(body);
  const siblings = store.blocks.filter((block) => block.pageId === input.pageId && block.parentBlockId === input.parentBlockId);
  const afterIndex = input.afterBlockId ? siblings.findIndex((block) => block.id === input.afterBlockId) : -1;
  const before = siblings[afterIndex]?.sortOrder ?? null;
  const after = siblings[afterIndex + 1]?.sortOrder ?? null;
  const block: Block = {
    id: crypto.randomUUID(),
    pageId: input.pageId,
    parentBlockId: input.parentBlockId,
    type: input.type as Block["type"],
    content: input.content,
    sortOrder: midpoint(before, after)
  };
  store.blocks.push(block);
  return block;
}

export function movePageRoute(store: BlockrStore, input: { pageId: string; parentPageId: string | null }) {
  if (wouldCreatePageCycle(store.pages, input.pageId, input.parentPageId)) {
    throw new Error("Cannot move a page under its own descendant");
  }
  store.pages = store.pages.map((page) => page.id === input.pageId ? { ...page, parentPageId: input.parentPageId } : page);
}

