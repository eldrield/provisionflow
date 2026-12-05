"use client";

import { Loader2 } from "lucide-react";
import { Checkbox } from "~/components/ui/checkbox";
import { api, type RouterOutputs } from "~/trpc/react";
import { toast } from "sonner";
import { TaskStatus } from "~/server/db";

type TaskItem = RouterOutputs["task"]["getByRequest"][number];

interface TaskRowProps {
  task: TaskItem;
  requestId: string;
}

export function TaskRow({ task, requestId }: TaskRowProps) {
  const utils = api.useUtils();
  const isComplete = task.status === TaskStatus.COMPLETE;

  const mutation = api.task.markComplete.useMutation({
    onMutate: async ({ taskId }: { taskId: string }) => {
      await utils.task.getByRequest.cancel({ requestId });
      const prev = utils.task.getByRequest.getData({ requestId });
      utils.task.getByRequest.setData({ requestId }, (old: typeof prev) =>
        (old ?? []).map((t: NonNullable<typeof prev>[number]) =>
          t.id === taskId
            ? { ...t, status: TaskStatus.COMPLETE, completedAt: new Date() }
            : t,
        ),
      );
      return { prev } as const;
    },
    onError: (_e, _v, ctx) => {
      utils.task.getByRequest.setData({ requestId }, ctx?.prev);
      toast.error("La tâche n'a pas pu être mise à jour.", { duration: 4000 });
    },
    onSettled: async () => {
      await utils.task.getByRequest.invalidate({ requestId });
    },
  });

  return (
    <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-900 border border-slate-700">
      {mutation.isPending ? (
        <Loader2 className="w-3 h-3 animate-spin text-slate-400 flex-shrink-0" />
      ) : (
        <Checkbox
          checked={isComplete}
          disabled={isComplete}
          onCheckedChange={(checked: boolean) => {
            if (checked && !isComplete) {
              mutation.mutate({ taskId: task.id });
            }
          }}
          className="border-slate-600 data-[state=checked]:bg-emerald-500 data-[state=checked]:border-emerald-500"
        />
      )}
      <span className={`text-sm flex-1 ${isComplete ? "line-through text-slate-500" : "text-slate-200"}`}>
        {task.title}
      </span>
      <span className="text-xs text-slate-600">#{task.order}</span>
    </div>
  );
}

export function TaskRowSkeleton() {
  return (
    <div className="bg-slate-800 animate-pulse rounded h-10 w-full" />
  );
}
