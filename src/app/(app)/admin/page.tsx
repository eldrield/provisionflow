"use client";

import { UserTable } from "~/components/admin/UserTable";
import { UserDetailPanel } from "~/components/admin/UserDetailPanel";
import { useState } from "react";
import { api } from "~/trpc/react";
import type { RouterOutputs } from "~/trpc/react";

type User = RouterOutputs["user"]["getAll"][number];

export default function AdminPage() {
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const { data: users } = api.user.getAll.useQuery();

  const selectedUser = selectedUserId
    ? (users?.find((u: User) => u.id === selectedUserId) ?? null)
    : null;

  return (
    <div className="p-6 flex gap-6">
      <div className="flex-1 min-w-0">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-slate-100">
            Gestion des utilisateurs
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Créez, modifiez et désactivez les comptes utilisateurs.
          </p>
        </div>
        <UserTable
          onSelectUser={(userId: string, _user: User) => setSelectedUserId(userId)}
          selectedUserId={selectedUserId}
        />
      </div>
      {selectedUser && (
        <div className="w-96 shrink-0">
          <UserDetailPanel user={selectedUser} />
        </div>
      )}
    </div>
  );
}
