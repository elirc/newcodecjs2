import type { Block, Page } from "../domain/types";

interface PageEditorProps {
  page: Page;
  blocks: Block[];
  onUpdateTitle: (title: string) => void;
  onUpdateBlock: (blockId: string, content: Record<string, unknown>) => void;
  onSlashCommand: (afterBlockId: string, type: Block["type"]) => void;
}

export function PageEditor({ page, blocks, onUpdateTitle, onUpdateBlock, onSlashCommand }: PageEditorProps) {
  return (
    <main className="mx-auto max-w-3xl p-10">
      <input
        className="mb-8 w-full text-4xl font-bold outline-none"
        value={page.title}
        onChange={(event) => onUpdateTitle(event.target.value)}
      />
      <div className="space-y-2">
        {blocks.map((block) => (
          <div key={block.id} className="group flex gap-2">
            <button className="opacity-0 group-hover:opacity-100" aria-label="Drag block">::</button>
            <BlockRenderer block={block} onUpdate={(content) => onUpdateBlock(block.id, content)} />
            <button className="opacity-0 group-hover:opacity-100" onClick={() => onSlashCommand(block.id, "text")}>+</button>
          </div>
        ))}
      </div>
    </main>
  );
}

function BlockRenderer({ block, onUpdate }: { block: Block; onUpdate: (content: Record<string, unknown>) => void }) {
  if (block.type === "divider") return <hr className="my-4" />;
  if (block.type === "todo") {
    return (
      <label className="flex flex-1 items-center gap-2">
        <input
          type="checkbox"
          checked={Boolean(block.content.checked)}
          onChange={(event) => onUpdate({ ...block.content, checked: event.target.checked })}
        />
        <input className="flex-1 outline-none" defaultValue={String(block.content.text ?? "")} />
      </label>
    );
  }
  return <input className="flex-1 outline-none" defaultValue={String(block.content.text ?? "")} />;
}

