import type { Block, Page } from "./types";

export interface SearchDocument {
  pageId: string;
  workspaceId: string;
  title: string;
  body: string;
  updatedAt: string;
}

export interface SearchResult {
  pageId: string;
  title: string;
  score: number;
  snippet: string;
}

export function buildSearchDocuments(pages: Page[], blocks: Block[]): SearchDocument[] {
  return pages
    .filter((page) => !page.archivedAt)
    .map((page) => {
      const pageBlocks = blocks.filter((block) => block.pageId === page.id);
      return {
        pageId: page.id,
        workspaceId: page.workspaceId,
        title: page.title,
        body: pageBlocks.map(extractBlockText).join("\n"),
        updatedAt: page.lastEditedAt
      };
    });
}

export function searchDocuments(documents: SearchDocument[], query: string, workspaceId: string): SearchResult[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  return documents
    .filter((document) => document.workspaceId === workspaceId)
    .map((document) => {
      const haystack = `${document.title} ${document.body}`.toLowerCase();
      const score = terms.reduce((sum, term) => sum + occurrences(haystack, term), 0);
      return {
        pageId: document.pageId,
        title: document.title,
        score,
        snippet: buildSnippet(document.body || document.title, terms[0] ?? "")
      };
    })
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score);
}

function extractBlockText(block: Block): string {
  if (typeof block.content.text === "string") return block.content.text;
  if (typeof block.content.code === "string") return block.content.code;
  if (Array.isArray(block.content.richText)) {
    return block.content.richText.map((span) => typeof span === "object" && span && "text" in span ? String(span.text) : "").join("");
  }
  return "";
}

function occurrences(text: string, term: string): number {
  if (!term) return 0;
  return text.split(term).length - 1;
}

function buildSnippet(text: string, term: string): string {
  const index = text.toLowerCase().indexOf(term.toLowerCase());
  if (index < 0) return text.slice(0, 120);
  return text.slice(Math.max(0, index - 40), index + term.length + 80);
}

