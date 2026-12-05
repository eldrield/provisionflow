"use client";

import { useState } from "react";
import { toast } from "sonner";
import { api } from "~/trpc/react";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "~/components/ui/sheet";
import { InlineConfirm } from "~/components/requests/InlineConfirm";
import { DepartmentForm } from "~/components/admin/DepartmentForm";
import { Loader2, Plus, Edit, Users } from "lucide-react";
import type { RouterOutputs } from "~/trpc/react";

type Department = RouterOutputs["department"]["getAll"][number];
type User = RouterOutputs["user"]["getAll"][number];

export default function DepartmentsPage() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [pendingDeactivateId, setPendingDeactivateId] = useState<string | null>(null);
  const [pendingActivateId, setPendingActivateId] = useState<string | null>(null);

  const { data: departments, isLoading } = api.department.getAll.useQuery();
  const { data: users } = api.user.getAll.useQuery();
  const utils = api.useUtils();

  const deactivateMutation = api.department.deactivate.useMutation({
    onSuccess: () => {
      void utils.department.getAll.invalidate();
      void utils.department.getActive.invalidate();
      setPendingDeactivateId(null);
    },
    onError: (error) => {
      toast.error(error.message);
      setPendingDeactivateId(null);
    },
  });

  const activateMutation = api.department.activate.useMutation({
    onSuccess: () => {
      void utils.department.getAll.invalidate();
      void utils.department.getActive.invalidate();
      setPendingActivateId(null);
    },
    onError: (error) => {
      toast.error(error.message);
      setPendingActivateId(null);
    },
  });

  const availableManagers = users?.filter((u: User) => u.role === "MANAGER" && u.isActive) ?? [];

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="mb-6">
          <div className="h-7 w-56 bg-slate-800 rounded animate-pulse" />
          <div className="h-4 w-80 bg-slate-800 rounded animate-pulse mt-2" />
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-2">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-12 w-full bg-slate-800 rounded animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-slate-100">
          Gestion des départements
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Créez et gérez les départements de votre organisation.
        </p>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-lg">
        <div className="p-4 border-b border-slate-800">
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger>
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                Nouveau département
              </Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Ajouter un département</SheetTitle>
              </SheetHeader>
              <DepartmentForm
                availableManagers={availableManagers}
                onSuccess={() => setSheetOpen(false)}
              />
            </SheetContent>
          </Sheet>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nom</TableHead>
              <TableHead>Gestionnaire</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {departments?.map((item: Department) => (
              <TableRow key={item.id}>
                <TableCell className="font-medium">{item.name}</TableCell>
                <TableCell>
                  {item.manager ? (
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4" />
                      <span>{item.manager.username}</span>
                      <Badge variant="outline" className="text-xs">
                        MANAGER
                      </Badge>
                    </div>
                  ) : (
                    <span className="text-slate-400">Aucun</span>
                  )}
                </TableCell>
                <TableCell>
                  <Badge variant={item.isActive ? "default" : "secondary"}>
                    {item.isActive ? "Actif" : "Inactif"}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Sheet
                      open={editingDept?.id === item.id}
                      onOpenChange={(open) => !open && setEditingDept(null)}
                    >
                      <SheetTrigger>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingDept(item)}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                      </SheetTrigger>
                      <SheetContent>
                        <SheetHeader>
                          <SheetTitle>Modifier un département</SheetTitle>
                        </SheetHeader>
                        <DepartmentForm
                          initialData={editingDept}
                          availableManagers={availableManagers}
                          onSuccess={() => setEditingDept(null)}
                        />
                      </SheetContent>
                    </Sheet>

                    {item.isActive ? (
                      <InlineConfirm
                        message="Désactiver ce département ? Cette action est irréversible."
                        confirmText="Désactiver"
                        onConfirm={() => {
                          setPendingDeactivateId(item.id);
                          deactivateMutation.mutate({ id: item.id });
                        }}
                        isPending={pendingDeactivateId === item.id}
                      >
                        <Button variant="ghost" size="sm">
                          Désactiver
                        </Button>
                      </InlineConfirm>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setPendingActivateId(item.id);
                          activateMutation.mutate({ id: item.id });
                        }}
                        disabled={pendingActivateId === item.id}
                      >
                        {pendingActivateId === item.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          "Réactiver"
                        )}
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

