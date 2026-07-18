import type { Block, Page } from "./types";

export function instantiateTemplate(input: {
  templatePage: Page;
  templateBlocks: Block[];
  parentPageId: string | null;
  createdBy: string;
  now: string;
}): { page: Page; blocks: Block[] } {
  const pageId = crypto.randomUUID();
  const blockIdMap = new Map<string, string>();

  const page: Page = {
    ...input.templatePage,
    id: pageId,
    parentPageId: input.parentPageId,
    createdBy: input.createdBy,
    lastEditedBy: input.createdBy,
    lastEditedAt: input.now,
    isTemplate: false,
    archivedAt: null
  };

  for (const block of input.templateBlocks) {
    blockIdMap.set(block.id, crypto.randomUUID());
  }

  const blocks = input.templateBlocks.map((block) => ({
    ...block,
    id: blockIdMap.get(block.id)!,
    pageId,
    parentBlockId: block.parentBlockId ? blockIdMap.get(block.parentBlockId) ?? null : null
  }));

  return { page, blocks };
}

