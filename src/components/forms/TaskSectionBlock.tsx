"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { api } from "~/trpc/react";
import { toast } from "sonner";

interface TaskSectionBlockProps {
  block: {
    id: string;
    label: string;
    taskSection?: {
      catalogItems: Array<{
        id: string;
        name: string;
      }>;
    } | null;
  };
  requestId: string;
  initialValue?: Record<string, Record<string, boolean>>;
}

export function TaskSectionBlock({ block, requestId, initialValue }: TaskSectionBlockProps) {
  const [cellState, setCellState] = useState<Record<string, Record<string, boolean>>>(initialValue ?? {});
  const [pendingCell, setPendingCell] = useState<string | null>(null);

  const saveTaskCellMutation = api.formResponse.saveTaskCell.useMutation({
    onError: () => toast.error("La case n'a pas pu être sauvegardée."),
    onSettled: () => setPendingCell(null),
  });

  function handleToggle(itemId: string, column: "toDo" | "done" | "configured" | "tested", checked: boolean) {
    setCellState((prev) => ({
      ...prev,
      [itemId]: { ...(prev[itemId] ?? { toDo: false, done: false, configured: false, tested: false }), [column]: checked },
    }));
    setPendingCell(`${itemId}-${column}`);
    saveTaskCellMutation.mutate({ requestId, blockId: block.id, itemId, column, checked });
  }

  if (!block.taskSection) {
    return null;
  }

  return (
    <div className="space-y-4">
      <h3 className="text-slate-300 font-medium">{block.label}</h3>
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className="text-left text-slate-400 font-medium pb-2">Élément</th>
            <th className="text-center text-slate-400 font-medium pb-2">À faire</th>
            <th className="text-center text-slate-400 font-medium pb-2">Fait</th>
            <th className="text-center text-slate-400 font-medium pb-2">Configuré</th>
            <th className="text-center text-slate-400 font-medium pb-2">Testé</th>
          </tr>
        </thead>
        <tbody>
          {block.taskSection.catalogItems.map((item) => (
            <tr key={item.id} className="border-t border-slate-700">
              <td className="py-2 text-slate-300">{item.name}</td>
              {(["toDo", "done", "configured", "tested"] as const).map((col) => {
                const cellKey = `${item.id}-${col}`;
                const isPending = pendingCell === cellKey;
                return (
                  <td key={col} className="text-center py-2">
                    <input
                      type="checkbox"
                      checked={cellState[item.id]?.[col] ?? false}
                      onChange={(e) => handleToggle(item.id, col, e.target.checked)}
                      className="h-4 w-4 accent-blue-500"
                      disabled={isPending}
                    />
                    {isPending && (
                      <Loader2 className="h-3 w-3 animate-spin inline ml-1" />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
