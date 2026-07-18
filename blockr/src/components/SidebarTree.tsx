import type { TreeNode } from "../domain/blockTree";
import type { Page } from "../domain/types";

interface SidebarTreeProps {
  nodes: TreeNode<Page>[];
  activePageId: string;
  onOpenPage: (pageId: string) => void;
}

export function SidebarTree({ nodes, activePageId, onOpenPage }: SidebarTreeProps) {
  return (
    <nav className="w-72 border-r bg-neutral-50 p-3">
      <h2 className="mb-3 text-xs font-semibold uppercase text-neutral-500">Pages</h2>
      <TreeList nodes={nodes} activePageId={activePageId} onOpenPage={onOpenPage} depth={0} />
    </nav>
  );
}

function TreeList({ nodes, activePageId, onOpenPage, depth }: SidebarTreeProps & { depth: number }) {
  return (
    <div>
      {nodes.map((node) => (
        <div key={node.item.id}>
          <button
            className={node.item.id === activePageId ? "w-full rounded bg-white p-2 text-left shadow-sm" : "w-full p-2 text-left hover:bg-white"}
            style={{ paddingLeft: `${8 + depth * 16}px` }}
            onClick={() => onOpenPage(node.item.id)}
          >
            <span className="mr-2">{node.item.icon ?? "doc"}</span>
            {node.item.title}
          </button>
          <TreeList nodes={node.children} activePageId={activePageId} onOpenPage={onOpenPage} depth={depth + 1} />
        </div>
      ))}
    </div>
  );
}

