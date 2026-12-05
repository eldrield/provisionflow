import { TaskRowSkeleton } from "./TaskRow";

export function RequestDetailSkeleton() {
  return (
    <div className="p-6">
      <div className="bg-slate-800 animate-pulse rounded h-6 w-48 mb-2" />
      <div className="bg-slate-800 animate-pulse rounded h-4 w-32 mb-4" />
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <TaskRowSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
