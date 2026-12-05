"use client";

import { useState, useEffect } from "react";
import { Loader2, Search, X } from "lucide-react";
import { toast } from "sonner";
import type { RequestType, RequestStatus } from "~/server/db";
import { api } from "~/trpc/react";
import { InlineConfirm } from "~/components/requests/InlineConfirm";
import { StatusBadge } from "~/components/requests/StatusBadge";
import { PriorityBadge } from "~/components/requests/StatusBadge";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";

type SearchResult = {
  id: string;
  employeeName: string;
  employeeDepartment: string;
  employeeSite: string;
  type: RequestType;
  status: RequestStatus;
  priority: "URGENT" | "STANDARD" | "LOW";
  _count: { tasks: number };
};

export function ComplianceSearchPanel() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [deleteStep, setDeleteStep] = useState<"none" | "first" | "second">("none");
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading } = api.compliance.search.useQuery(
    { name: debouncedSearch },
    { enabled: debouncedSearch.length >= 1 }
  );

  const utils = api.useUtils();

  const anonymizeMutation = api.compliance.anonymize.useMutation({
    onSuccess: () => {
      toast.success("Données anonymisées.");
      void utils.compliance.search.invalidate();
    },
    onError: (error) => {
      toast.error(error.message ?? "L'opération a échoué.", { duration: 4000 });
    },
  });

  const deleteMutation = api.compliance.delete.useMutation({
    onSuccess: () => {
      toast.success("Données supprimées.");
      void utils.compliance.search.invalidate();
      setDeleteStep("none");
      setPendingDeleteId(null);
    },
    onError: (error) => {
      toast.error(error.message ?? "L'opération a échoué.", { duration: 4000 });
      setDeleteStep("none");
      setPendingDeleteId(null);
    },
  });

  const handleAnonymize = (requestId: string) => {
    anonymizeMutation.mutate({ requestId });
  };

  const handleDeleteFirstConfirm = (requestId: string) => {
    setPendingDeleteId(requestId);
    setDeleteStep("second");
  };

  const handleDeleteSecondConfirm = () => {
    if (pendingDeleteId) {
      deleteMutation.mutate({ requestId: pendingDeleteId });
    }
  };

  const handleCancelDelete = () => {
    setDeleteStep("none");
    setPendingDeleteId(null);
  };

  return (
    <div className="space-y-6">
      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
        <Input
          placeholder="Rechercher par nom d'employé..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="pl-10 bg-slate-800 border-slate-700 text-white placeholder-slate-400"
        />
      </div>

      {/* Results */}
      {isLoading && debouncedSearch.length >= 1 ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-slate-800 animate-pulse rounded-lg p-4"
              style={{ height: "80px" }}
            />
          ))}
        </div>
      ) : data && data.length > 0 ? (
        <div className="space-y-3">
          {data.map((request: SearchResult) => (
            <div
              key={request.id}
              className="bg-slate-800 border border-slate-700 rounded-lg p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <h3 className="text-white font-medium">{request.employeeName}</h3>
                  <p className="text-slate-400 text-sm">
                    {request.employeeDepartment} • {request.employeeSite}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={request.status} />
                  <PriorityBadge priority={request.priority} />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="text-sm text-slate-400">
                  <span className="capitalize">{request.type.toLowerCase()}</span> •{" "}
                  {request._count.tasks} tâche{request._count.tasks !== 1 ? "s" : ""}
                </div>

                <div className="flex items-center gap-2">
                  {/* Anonymize Button */}
                  <InlineConfirm
                    message="Anonymiser les données de cet employé ? Cette action masquera les informations personnelles."
                    onConfirm={() => handleAnonymize(request.id)}
                    isPending={anonymizeMutation.isPending}
                  >
                    <div className="h-8 text-xs border-amber-600 text-amber-400 hover:bg-amber-600 hover:text-white rounded px-2.5 flex items-center justify-center cursor-pointer transition-colors">
                      {anonymizeMutation.isPending ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        "Anonymiser"
                      )}
                    </div>
                  </InlineConfirm>

                  {/* Delete Buttons */}
                  {deleteStep === "second" && pendingDeleteId === request.id ? (
                    <div className="flex items-center gap-2">
                      <InlineConfirm
                        message="Cette action est définitive et irréversible."
                        confirmText="Supprimer définitivement"
                        onConfirm={handleDeleteSecondConfirm}
                        isPending={deleteMutation.isPending}
                      >
                        <div className="h-8 text-xs border-red-600 text-red-400 hover:bg-red-600 hover:text-white rounded px-2.5 flex items-center justify-center cursor-pointer transition-colors">
                          {deleteMutation.isPending ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            "Confirmer"
                          )}
                        </div>
                      </InlineConfirm>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleCancelDelete}
                        className="h-8 text-xs border-slate-600 text-slate-400 hover:bg-slate-600 hover:text-white"
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  ) : (
                    <InlineConfirm
                      message="Supprimer toutes les données liées à cet employé ?"
                      onConfirm={() => handleDeleteFirstConfirm(request.id)}
                      isPending={false}
                    >
                      <div className="h-8 text-xs border-red-600 text-red-400 hover:bg-red-600 hover:text-white rounded px-2.5 flex items-center justify-center cursor-pointer transition-colors">
                        Supprimer
                      </div>
                    </InlineConfirm>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : debouncedSearch.length >= 1 ? (
        <div className="text-center py-8">
          <p className="text-slate-400">Aucun résultat trouvé pour "{debouncedSearch}"</p>
        </div>
      ) : null}
    </div>
  );
}
