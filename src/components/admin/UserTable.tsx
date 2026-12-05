"use client";

import { useState } from "react";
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
import { InlineConfirm } from "~/components/requests/InlineConfirm";
import { UserForm } from "./UserForm";
import { toast } from "sonner";
import type { RouterOutputs } from "~/trpc/react";

interface UserTableProps {
  onSelectUser: (userId: string, user: RouterOutputs["user"]["getAll"][number]) => void;
  selectedUserId: string | null;
}

type User = RouterOutputs["user"]["getAll"][number];

export function UserTable({ onSelectUser, selectedUserId }: UserTableProps) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  
  const { data: users, isLoading } = api.user.getAll.useQuery();
  const utils = api.useUtils();

  const deactivateMutation = api.user.deactivate.useMutation({
    onSuccess: () => {
      toast.success("Utilisateur désactivé.");
      utils.user.getAll.invalidate();
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-slate-800 animate-pulse h-4 w-full rounded" />
        ))}
      </div>
    );
  }

  const roleBadgeColors = {
    ADMIN: "bg-purple-500/20 text-purple-300",
    SUPERVISOR: "bg-blue-500/20 text-blue-300",
    TECHNICIAN: "bg-slate-500/20 text-slate-300",
    HR: "bg-emerald-500/20 text-emerald-300",
    MANAGER: "bg-amber-500/20 text-amber-300",
  };

  const formatDate = (date: Date | null) => {
    if (!date) return "—";
    return Intl.DateTimeFormat("fr-CA", { dateStyle: "medium" }).format(
      new Date(date),
    );
  };

  return (
    <>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold text-slate-100">Utilisateurs</h2>
        <Button onClick={() => setShowCreateForm(true)}>
          + Nouvel utilisateur
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nom d'utilisateur</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Rôle</TableHead>
            <TableHead>Statut</TableHead>
            <TableHead>Dernière connexion</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users?.map((user: User) => (
            <TableRow
              key={user.id}
              className={`cursor-pointer ${
                selectedUserId === user.id ? "bg-slate-800" : ""
              }`}
              onClick={() => onSelectUser(user.id, user)}
            >
              <TableCell className="font-medium">{user.username}</TableCell>
              <TableCell>{user.email || "—"}</TableCell>
              <TableCell>
                <Badge className={roleBadgeColors[user.role as keyof typeof roleBadgeColors]}>
                  {user.role}
                </Badge>
              </TableCell>
              <TableCell>
                <span
                  className={
                    user.isActive ? "text-emerald-400" : "text-slate-500"
                  }
                >
                  {user.isActive ? "Actif" : "Inactif"}
                </span>
              </TableCell>
              <TableCell>{formatDate(user.lastLoginAt)}</TableCell>
              <TableCell>
                {user.isActive && (
                  <InlineConfirm
                    message="Désactiver cet utilisateur ? Cette action est irréversible."
                    confirmText="Désactiver"
                    cancelText="Annuler"
                    onConfirm={() => {
                      deactivateMutation.mutate({ id: user.id });
                    }}
                  >
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={(e) => e.stopPropagation()}
                    >
                      Désactiver
                    </Button>
                  </InlineConfirm>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {showCreateForm && (
        <UserForm
          onClose={() => setShowCreateForm(false)}
          onSuccess={() => {
            setShowCreateForm(false);
            utils.user.getAll.invalidate();
          }}
        />
      )}
    </>
  );
}
