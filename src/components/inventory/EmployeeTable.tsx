"use client";

import { Pencil } from "lucide-react";
import { Button } from "~/components/ui/button";
import { AssetTag } from "./AssetTag";
import type { RouterOutputs } from "~/trpc/react";

type EmployeeRow = RouterOutputs["employee"]["getAll"][number];

interface EmployeeTableProps {
  employees: EmployeeRow[];
  isLoading: boolean;
  onSelectEmployee: (employee: EmployeeRow) => void;
  onEditEmployee?: (employee: EmployeeRow) => void;
}

export function EmployeeTable({
  employees,
  isLoading,
  onSelectEmployee,
  onEditEmployee,
}: EmployeeTableProps) {
  const formatDate = (date: Date | string | null | undefined) => {
    if (!date) return "—";
    const d = new Date(date);
    return new Intl.DateTimeFormat('fr-CA', { 
      dateStyle: 'medium' 
    }).format(d);
  };

  const getLaptopAsset = (employee: EmployeeRow) => {
    return employee.employeeAssets.find((ea: EmployeeRow["employeeAssets"][number]) => ea.assetType === "LAPTOP");
  };

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-12 bg-slate-700/50 rounded animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (employees.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-slate-400">Aucun employé trouvé.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-700">
            <th className="text-left py-3 px-4 font-medium text-slate-300">Nom</th>
            <th className="text-left py-3 px-4 font-medium text-slate-300">Titre</th>
            <th className="text-left py-3 px-4 font-medium text-slate-300">Département</th>
            <th className="text-left py-3 px-4 font-medium text-slate-300">Site</th>
            <th className="text-left py-3 px-4 font-medium text-slate-300">Laptop</th>
            <th className="text-left py-3 px-4 font-medium text-slate-300">Date d'entrée</th>
            {onEditEmployee && (
              <th className="text-left py-3 px-4 font-medium text-slate-300">Actions</th>
            )}
          </tr>
        </thead>
        <tbody>
          {employees.map((employee) => {
            const laptopAsset = getLaptopAsset(employee);
            
            return (
              <tr
                key={employee.id}
                className="border-b border-slate-700/50 hover:bg-slate-800/50 cursor-pointer transition-colors"
                onClick={() => onSelectEmployee(employee)}
              >
                <td className="py-3 px-4">
                  <div>
                    <div className="font-medium text-slate-100">
                      {employee.lastName}, {employee.firstName}
                    </div>
                  </div>
                </td>
                <td className="py-3 px-4">
                  <span className={employee.title ? "text-slate-200" : "text-slate-400"}>
                    {employee.title || "—"}
                  </span>
                </td>
                <td className="py-3 px-4">
                  <span className={employee.department ? "text-slate-200" : "text-slate-400"}>
                    {employee.department?.name || "—"}
                  </span>
                </td>
                <td className="py-3 px-4">
                  <span className={employee.site ? "text-slate-200" : "text-slate-400"}>
                    {employee.site || "—"}
                  </span>
                </td>
                <td className="py-3 px-4">
                  {laptopAsset ? (
                    <AssetTag tag={laptopAsset.asset.tag} />
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
                <td className="py-3 px-4">
                  <span className={employee.startDate ? "text-slate-200" : "text-slate-400"}>
                    {formatDate(employee.startDate)}
                  </span>
                </td>
                {onEditEmployee && (
                  <td className="py-3 px-4">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditEmployee(employee);
                      }}
                      className="text-slate-400 hover:text-slate-200 hover:bg-slate-700"
                    >
                      <Pencil className="w-4 h-4" />
                    </Button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
