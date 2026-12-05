interface StatCardProps {
  label: string;
  value: number | undefined; // undefined = loading
  isOverdue?: boolean; // true → count + label render in text-red-400
  error?: boolean; // query error flag
}

export function StatCard({ label, value, isOverdue, error }: StatCardProps) {
  // Error state
  if (error) {
    return (
      <div className="rounded-lg bg-slate-900 border border-slate-700 p-4">
        <p className="text-red-400 text-sm">Erreur lors du chargement.</p>
      </div>
    );
  }

  // Loading skeleton — when value === undefined
  if (value === undefined) {
    return (
      <div className="rounded-lg bg-slate-900 border border-slate-700 p-4">
        <div className="bg-slate-800 animate-pulse h-8 w-16 rounded mb-2" />
        <div className="bg-slate-800 animate-pulse h-4 w-24 rounded" />
      </div>
    );
  }

  // Loaded state
  const isOverdueAndPositive = isOverdue && value > 0;

  return (
    <div className="rounded-lg bg-slate-900 border border-slate-700 p-4">
      <p className={`text-3xl font-bold ${isOverdueAndPositive ? "text-red-400" : "text-slate-100"}`}>
        {value}
      </p>
      <p className={`text-sm mt-1 ${isOverdueAndPositive ? "text-red-400" : "text-slate-400"}`}>
        {label}
      </p>
    </div>
  );
}
