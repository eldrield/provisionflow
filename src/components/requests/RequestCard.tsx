"use client";

import { useState, useEffect } from "react";
import { RequestStatus } from "~/server/db";
import { StatusBadge, PriorityBadge } from "./StatusBadge";
import type { RouterOutputs } from "~/trpc/react";

type RequestListItem =
  | RouterOutputs["request"]["list"][number]
  | RouterOutputs["request"]["listForTechnician"][number]
  | RouterOutputs["request"]["getAll"][number];

interface RequestCardProps {
  request: RequestListItem;
  onClick?: () => void;
  isActive?: boolean;
}

export function RequestCard({ request, onClick, isActive }: RequestCardProps) {
  const [isExiting, setIsExiting] = useState(false);
  const isOverdue = request.status === RequestStatus.OVERDUE;
  const isCompleted = request.status === RequestStatus.COMPLETE;
  
  // Trigger exit animation when request becomes COMPLETE
  useEffect(() => {
    if (isCompleted && !isExiting) {
      const timer = setTimeout(() => {
        setIsExiting(true);
      }, 100); // Small delay to ensure the COMPLETE status is rendered first
      
      return () => clearTimeout(timer);
    }
  }, [isCompleted, isExiting]);
  
  const cardClassName = `
    p-4 rounded-lg border cursor-pointer transition-all duration-200 ease-in-out
    ${isOverdue ? "bg-[#1a0505] border-red-800" : "bg-slate-900 border-slate-700"}
    ${isExiting ? "opacity-0 -translate-x-2" : isCompleted ? "opacity-[0.55]" : ""}
    ${isActive ? "ring-2 ring-blue-500" : "hover:border-slate-600"}
  `;

  return (
    <div className={cardClassName} onClick={onClick}>
      <div className="flex justify-between items-start mb-2">
        <h3 className="font-medium text-white">{request.employeeName}</h3>
        <div className="flex gap-2 items-center">
          <PriorityBadge priority={request.priority} />
          <StatusBadge status={request.status} />
        </div>
      </div>
      
      <div className="flex items-center gap-4 text-sm text-slate-400 mb-2">
        <span>{request.employeeDepartment}</span>
        <span>•</span>
        <span>{request.employeeSite}</span>
      </div>
      
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-2">
          {request.dueDate && (
            <span className="text-xs text-slate-500">
              Échéance: {Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium' }).format(new Date(request.dueDate))}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {request._count.tasks > 0 && (
            <span className="text-xs text-slate-500">
              {request._count.tasks} tâche{request._count.tasks > 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function RequestCardSkeleton() {
  return (
    <div className="bg-slate-800 animate-pulse rounded-lg h-20 w-full" />
  );
}
