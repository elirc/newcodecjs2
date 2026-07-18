import type { Block, Page } from "./types";

export interface TreeNode<T> {
  item: T;
  children: TreeNode<T>[];
}

export function buildBlockTree(blocks: Block[]): TreeNode<Block>[] {
  return buildTree(blocks, (block) => block.id, (block) => block.parentBlockId);
}

export function buildPageTree(pages: Page[]): TreeNode<Page>[] {
  return buildTree(pages, (page) => page.id, (page) => page.parentPageId);
}

export function midpoint(before: number | null, after: number | null): number {
  if (before === null && after === null) return 1000;
  if (before === null && after !== null) return after - 1000;
  if (before !== null && after === null) return before + 1000;
  return (before + after) / 2;
}

export function wouldCreatePageCycle(pages: Page[], pageId: string, newParentPageId: string | null): boolean {
  let cursor = newParentPageId;
  while (cursor) {
    if (cursor === pageId) return true;
    cursor = pages.find((page) => page.id === cursor)?.parentPageId ?? null;
  }
  return false;
}

function buildTree<T>(items: T[], getId: (item: T) => string, getParentId: (item: T) => string | null): TreeNode<T>[] {
  const nodes = new Map<string, TreeNode<T>>();
  for (const item of items) {
    nodes.set(getId(item), { item, children: [] });
  }

  const roots: TreeNode<T>[] = [];
  for (const item of items) {
    const parentId = getParentId(item);
    const node = nodes.get(getId(item))!;
    if (!parentId) {
      roots.push(node);
    } else {
      nodes.get(parentId)?.children.push(node);
    }
  }

  const sortNode = (node: TreeNode<T>) => {
    node.children.sort((a, b) => Number((a.item as { sortOrder?: number }).sortOrder ?? 0) - Number((b.item as { sortOrder?: number }).sortOrder ?? 0));
    node.children.forEach(sortNode);
  };
  roots.forEach(sortNode);
  return roots;
}

