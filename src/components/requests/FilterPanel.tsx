"use client";

import { useFilterStore } from "~/store/filters";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";

interface FilterPanelProps {
  technicians: { id: string; username: string }[];
  departments: { id: string; name: string }[];
  isOpen: boolean;
  onToggle: () => void;
  count: number;
}

const statusLabels = {
  PENDING: "En attente",
  IN_PROGRESS: "En cours",
  COMPLETE: "Clôturé",
  OVERDUE: "En retard",
  BLOCKED: "Bloqué",
};

export function FilterPanel({
  technicians,
  departments,
  isOpen,
  onToggle,
  count,
}: FilterPanelProps) {
  const {
    department,
    technicianId,
    status,
    dateFrom,
    setFilter,
    resetFilters,
    activeFilterCount,
  } = useFilterStore();
  const filterCount = activeFilterCount();

  const getFilterBadgeLabel = (key: string, value: string) => {
    switch (key) {
      case "department": {
        return `Dept: ${value}`;
      }
      case "technicianId": {
        const tech = technicians.find((t) => t.id === value);
        return `Tech: ${tech?.username ?? value}`;
      }
      case "status": {
        return `Statut: ${statusLabels[value as keyof typeof statusLabels] ?? value}`;
      }
      case "dateFrom": {
        return `Depuis: ${value}`;
      }
      default:
        return value;
    }
  };

  const activeFilters = [
    { key: "department", value: department },
    { key: "technicianId", value: technicianId },
    { key: "status", value: status },
    { key: "dateFrom", value: dateFrom },
  ].filter((filter) => filter.value !== null);

  return (
    <div className="mb-4">
      <Button
        variant="outline"
        size="sm"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="mb-2"
      >
        Filtres {filterCount > 0 && `(${filterCount})`}
      </Button>

      {isOpen && (
        <div className="bg-slate-900 rounded-lg border border-slate-700 p-4 space-y-3">
          {/* Filter Controls */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-400 block mb-1">Département</label>
              <Select
                value={department || ""}
                onValueChange={(value) => setFilter("department", value || null)}
              >
                <SelectTrigger className="h-8 text-sm bg-slate-800 border-slate-700">
                  <SelectValue placeholder="Tous les départements" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700">
                  <SelectItem value="">Tous les départements</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.name}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <label className="text-xs text-slate-400 block mb-1">Technicien</label>
              <Select
                value={technicianId || ""}
                onValueChange={(value) => setFilter("technicianId", value || null)}
              >
                <SelectTrigger className="h-8 text-sm bg-slate-800 border-slate-700">
                  <SelectValue placeholder="Tous les techniciens" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700">
                  <SelectItem value="">Tous les techniciens</SelectItem>
                  {technicians.map((tech) => (
                    <SelectItem key={tech.id} value={tech.id}>
                      {tech.username}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-xs text-slate-400 block mb-1">Statut</label>
              <Select
                value={status || ""}
                onValueChange={(value) => setFilter("status", value || null)}
              >
                <SelectTrigger className="h-8 text-sm bg-slate-800 border-slate-700">
                  <SelectValue placeholder="Tous les statuts" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700">
                  <SelectItem value="">Tous les statuts</SelectItem>
                  {Object.entries(statusLabels).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-xs text-slate-400 block mb-1">Date depuis</label>
              <Input
                type="date"
                value={dateFrom || ""}
                onChange={(e) => setFilter("dateFrom", e.target.value || null)}
                className="h-8 text-sm bg-slate-800 border-slate-700"
              />
            </div>
          </div>

          {/* Active Filter Badges */}
          {activeFilters.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-700">
              {activeFilters.map((filter) => (
                <span
                  key={filter.key}
                  className="bg-slate-700 text-slate-300 text-xs px-2 py-1 rounded inline-flex items-center gap-1"
                >
                  {getFilterBadgeLabel(filter.key, filter.value!)}
                  <button
                    onClick={() => setFilter(filter.key as "department" | "technicianId" | "status" | "dateFrom", null)}
                    className="text-slate-400 hover:text-slate-200 ml-1"
                    aria-label={`Retirer le filtre ${filter.key}`}
                  >
                    ×
                  </button>
                </span>
              ))}
              <button
                onClick={resetFilters}
                className="text-blue-400 text-xs cursor-pointer hover:text-blue-300"
              >
                Réinitialiser les filtres
              </button>
            </div>
          )}

          {/* Result Count */}
          <p className="text-slate-400 text-xs mt-2">{count} résultat(s)</p>
        </div>
      )}
    </div>
  );
}
