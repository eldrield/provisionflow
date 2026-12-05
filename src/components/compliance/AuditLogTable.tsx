"use client";

import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";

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

type AuditLogTableProps = {
  data: AuditLogEntry[];
};

export function AuditLogTable({ data }: AuditLogTableProps) {
  const formatTimestamp = (date: Date) => {
    return format(date, "dd/MM/yyyy HH:mm:ss", { locale: fr });
  };

  const getTargetDisplay = (targetType: string, targetId: string) => {
    return `${targetType} #${targetId.slice(-8)}`;
  };

  const getDetailsDisplay = (action: string, metadata: Record<string, unknown> | null) => {
    if (!metadata) return "—";
    
    // Actions de conformité : aucune donnée personnelle n'est conservée dans le journal
    if (action === "DATA_ANONYMIZED") return "Données personnelles anonymisées";
    if (action.startsWith("DATA_")) return "—";
    
    // For ASSET_* actions, show asset tag if available
    if (action.startsWith("ASSET_")) {
      return (metadata.assetTag as string) ?? "—";
    }
    
    return "—";
  };

  if (data.length === 0) {
    return (
      <div className="text-center py-8 text-slate-400">
        Aucune entrée de journal trouvée
      </div>
    );
  }

  return (
    <div className="rounded-md border border-slate-700">
      <Table>
        <TableHeader>
          <TableRow className="border-slate-700">
            <TableHead className="text-slate-300 font-medium">Date</TableHead>
            <TableHead className="text-slate-300 font-medium">Action</TableHead>
            <TableHead className="text-slate-300 font-medium">Utilisateur</TableHead>
            <TableHead className="text-slate-300 font-medium">Cible</TableHead>
            <TableHead className="text-slate-300 font-medium">Détails</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((entry) => (
            <TableRow 
              key={entry.id} 
              className="border-slate-700 hover:bg-slate-800/50"
            >
              <TableCell className="text-slate-300">
                {formatTimestamp(entry.createdAt)}
              </TableCell>
              <TableCell className="text-slate-300">
                <span className="font-mono text-xs bg-slate-700 px-2 py-1 rounded">
                  {entry.action}
                </span>
              </TableCell>
              <TableCell className="text-slate-300">
                <div>
                  <div className="font-medium">{entry.performedBy.username}</div>
                  <div className="text-xs text-slate-400">{entry.performedBy.role}</div>
                </div>
              </TableCell>
              <TableCell className="text-slate-300 font-mono text-sm">
                {getTargetDisplay(entry.targetType, entry.targetId)}
              </TableCell>
              <TableCell className="text-slate-300">
                {getDetailsDisplay(entry.action, entry.metadata)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
