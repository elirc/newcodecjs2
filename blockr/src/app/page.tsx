"use client";

import { useMemo, useState } from "react";
import { PageEditor } from "../components/PageEditor";
import { SidebarTree } from "../components/SidebarTree";
import { buildPageTree } from "../domain/blockTree";
import { blocks as seedBlocks, pages as seedPages } from "../data/seed";
import type { Block, Page } from "../domain/types";

export default function BlockrPage() {
  const [pages, setPages] = useState<Page[]>(seedPages);
  const [blocks, setBlocks] = useState<Block[]>(seedBlocks);
  const [activePageId, setActivePageId] = useState("pg_home");
  const pageTree = useMemo(() => buildPageTree(pages), [pages]);
  const activePage = pages.find((page) => page.id === activePageId) ?? pages[0];
  const activeBlocks = blocks.filter((block) => block.pageId === activePage.id && block.parentBlockId === null);

  return (
    <main className="flex min-h-screen">
      <SidebarTree nodes={pageTree} activePageId={activePageId} onOpenPage={setActivePageId} />
      <PageEditor
        page={activePage}
        blocks={activeBlocks}
        onUpdateTitle={(title) => setPages((current) => current.map((page) => page.id === activePage.id ? { ...page, title } : page))}
        onUpdateBlock={(blockId, content) => setBlocks((current) => current.map((block) => block.id === blockId ? { ...block, content } : block))}
        onSlashCommand={(afterBlockId, type) =>
          setBlocks((current) => [
            ...current,
            { id: crypto.randomUUID(), pageId: activePage.id, parentBlockId: null, type, content: { text: "" }, sortOrder: current.length * 1000 + 1000 }
          ])
        }
      />
    </main>
  );
}

