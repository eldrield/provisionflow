"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { api } from "~/trpc/react";
import { EmployeeTable } from "./EmployeeTable";
import { EmployeeDetailSheet } from "./EmployeeDetailSheet";
import type { RouterOutputs } from "~/trpc/react";

type EmployeeRow = RouterOutputs["employee"]["getAll"][number];

interface EmployeeTabProps {
  onEditEmployee?: (employee: EmployeeRow) => void;
}

export function EmployeeTab({ onEditEmployee }: EmployeeTabProps) {
  const { data: session } = useSession();
  const isSupervisorOrAdmin = session?.user?.role === "SUPERVISOR" || session?.user?.role === "ADMIN";

  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeRow | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const {
    data: employees,
    isLoading,
    error,
  } = api.employee.getAll.useQuery();

  const handleSelectEmployee = (employee: EmployeeRow) => {
    setSelectedEmployee(employee);
    setIsDetailOpen(true);
  };

  const handleCloseDetail = () => {
    setIsDetailOpen(false);
    setSelectedEmployee(null);
  };

  if (error) {
    return (
      <div className="p-6 text-center">
        <p className="text-red-400">Erreur lors du chargement des employés.</p>
      </div>
    );
  }

  return (
    <>
      <EmployeeTable
        employees={employees || []}
        isLoading={isLoading}
        onSelectEmployee={handleSelectEmployee}
        onEditEmployee={isSupervisorOrAdmin ? onEditEmployee : undefined}
      />

      <EmployeeDetailSheet
        employee={selectedEmployee}
        isOpen={isDetailOpen}
        onClose={handleCloseDetail}
      />
    </>
  );
}
