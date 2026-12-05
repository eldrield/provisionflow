"use client";

import { useState, useEffect, useMemo } from "react";
import { Calendar } from "~/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { Button } from "~/components/ui/button";
import { CalendarIcon, X } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { cn } from "~/lib/utils";

type AuditLogEntry = {
  id: string;
  action: string;
  createdAt: Date;
  performedBy: {
    username: string;
    role: string;
  };
  targetType: string;
  targetId: string;
  metadata: Record<string, unknown> | null;
};

type AuditLogFiltersProps = {
  data: AuditLogEntry[];
  onFiltersChange: (filters: {
    actionType?: string;
    dateFrom?: string;
    dateTo?: string;
  }) => void;
  totalCount: number;
  filteredCount: number;
};

export function AuditLogFilters({ 
  data, 
  onFiltersChange, 
  totalCount, 
  filteredCount 
}: AuditLogFiltersProps) {
  const [actionType, setActionType] = useState<string>("");
  const [dateFrom, setDateFrom] = useState<Date | undefined>(undefined);
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined);

  // Derive distinct action types from current data
  const actionTypes = useMemo(() => {
    const types = Array.from(new Set(data.map((entry) => entry.action)));
    return types.sort();
  }, [data]);

  // Debounced filter application
  useEffect(() => {
    const timer = setTimeout(() => {
      onFiltersChange({
        actionType: actionType || undefined,
        dateFrom: dateFrom ? format(dateFrom, "yyyy-MM-dd") : undefined,
        dateTo: dateTo ? format(dateTo, "yyyy-MM-dd") : undefined,
      });
    }, 300);

    return () => clearTimeout(timer);
  }, [actionType, dateFrom, dateTo, onFiltersChange]);

  const clearFilters = () => {
    setActionType("");
    setDateFrom(undefined);
    setDateTo(undefined);
  };

  const hasActiveFilters = actionType || dateFrom || dateTo;

  return (
    <div className="space-y-4">
      {/* Result count */}
      <div className="text-sm text-slate-400">
        Affichage de {filteredCount} entrée(s) sur {totalCount} total
      </div>

      {/* Filter controls */}
      <div className="flex flex-wrap gap-4 items-end">
        {/* Action type filter */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-300">
            Type d'action
          </label>
          <Select value={actionType} onValueChange={(value) => setActionType(value || "")}>
            <SelectTrigger className="w-[200px] bg-slate-800 border-slate-700 text-slate-300">
              <SelectValue placeholder="Tous les types" />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700">
              <SelectItem value="">Tous les types</SelectItem>
              {actionTypes.map((type) => (
                <SelectItem 
                  key={type} 
                  value={type}
                  className="text-slate-300 focus:bg-slate-700"
                >
                  {type}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Date from filter */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-300">
            Date de début
          </label>
          <Popover>
            <PopoverTrigger>
              <Button
                variant="outline"
                className={cn(
                  "w-[200px] justify-start text-left font-normal bg-slate-800 border-slate-700 text-slate-300",
                  !dateFrom && "text-slate-500"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {dateFrom ? format(dateFrom, "dd/MM/yyyy", { locale: fr }) : "Choisir une date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0 bg-slate-800 border-slate-700">
              <Calendar
                mode="single"
                selected={dateFrom}
                onSelect={setDateFrom}
                initialFocus
                locale={fr}
                className="bg-slate-800 text-slate-300"
              />
            </PopoverContent>
          </Popover>
        </div>

        {/* Date to filter */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-300">
            Date de fin
          </label>
          <Popover>
            <PopoverTrigger>
              <Button
                variant="outline"
                className={cn(
                  "w-[200px] justify-start text-left font-normal bg-slate-800 border-slate-700 text-slate-300",
                  !dateTo && "text-slate-500"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {dateTo ? format(dateTo, "dd/MM/yyyy", { locale: fr }) : "Choisir une date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0 bg-slate-800 border-slate-700">
              <Calendar
                mode="single"
                selected={dateTo}
                onSelect={setDateTo}
                initialFocus
                locale={fr}
                className="bg-slate-800 text-slate-300"
              />
            </PopoverContent>
          </Popover>
        </div>

        {/* Clear filters button */}
        {hasActiveFilters && (
          <Button
            variant="outline"
            onClick={clearFilters}
            className="bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
          >
            <X className="mr-2 h-4 w-4" />
            Effacer les filtres
          </Button>
        )}
      </div>
    </div>
  );
}
