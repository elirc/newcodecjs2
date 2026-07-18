import type { Page } from "./types";

export function archivePageTree(pages: Page[], pageId: string, now: string): Page[] {
  const descendantIds = collectDescendantIds(pages, pageId);
  const idsToArchive = new Set([pageId, ...descendantIds]);
  return pages.map((page) => idsToArchive.has(page.id) ? { ...page, archivedAt: now } : page);
}

export function restorePageOnly(pages: Page[], pageId: string): Page[] {
  return pages.map((page) => page.id === pageId ? { ...page, archivedAt: null } : page);
}

export function collectDescendantIds(pages: Page[], pageId: string): string[] {
  const children = pages.filter((page) => page.parentPageId === pageId);
  return children.flatMap((child) => [child.id, ...collectDescendantIds(pages, child.id)]);
}

