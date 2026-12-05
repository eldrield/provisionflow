"use client";

import { api } from "~/trpc/react";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Switch } from "~/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { toast } from "sonner";
import { PermissionsEditor } from "./PermissionsEditor";
import type { RouterOutputs } from "~/trpc/react";

interface UserDetailPanelProps {
  user: RouterOutputs["user"]["getAll"][number];
}

export function UserDetailPanel({ user }: UserDetailPanelProps) {
  const utils = api.useUtils();

  // Get permissions for the user
  const { data: permissionsData } = api.user.getPermissions.useQuery(
    { userId: user.id },
    { enabled: !!user.id }
  );

  const setRoleMutation = api.user.setRole.useMutation({
    onSuccess: () => {
      toast.success("Rôle mis à jour.");
      void utils.user.getAll.invalidate();
      void utils.user.getPermissions.invalidate({ userId: user.id });
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const setBackupAdminMutation = api.user.setBackupAdmin.useMutation({
    onSuccess: () => {
      toast.success("Paramètres mis à jour.");
      void utils.user.getAll.invalidate();
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const roleBadgeColors = {
    ADMIN: "bg-purple-500/20 text-purple-300",
    SUPERVISOR: "bg-blue-500/20 text-blue-300",
    TECHNICIAN: "bg-slate-500/20 text-slate-300",
    HR: "bg-emerald-500/20 text-emerald-300",
    MANAGER: "bg-amber-500/20 text-amber-300",
  };

  const roleLabels = {
    ADMIN: "Main Admin",
    SUPERVISOR: "IT Superviseur",
    TECHNICIAN: "IT Technicien",
    HR: "RH",
    MANAGER: "Chef de département",
  };

  const handleRoleChange = (newRole: string) => {
    setRoleMutation.mutate({
      id: user.id,
      role: newRole as RouterOutputs["user"]["getAll"][number]["role"],
    });
  };

  const handleBackupAdminChange = (checked: boolean) => {
    setBackupAdminMutation.mutate({
      id: user.id,
      isBackupAdmin: checked,
    });
  };

  return (
    <div className="w-96 shrink-0 bg-slate-900 rounded-lg p-6">
      {/* User Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <h3 className="text-lg font-semibold text-slate-100">{user.username}</h3>
          <Badge className={roleBadgeColors[user.role as keyof typeof roleBadgeColors]}>
            {user.role}
          </Badge>
        </div>
        <p className="text-sm text-slate-400">{user.email || "—"}</p>
      </div>

      {/* Role Section */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-slate-300 mb-2">
          Rôle
        </label>
        <div className="flex gap-2">
          <Select
            value={user.role}
            onValueChange={(value) => value && handleRoleChange(value)}
            disabled={setRoleMutation.isPending}
          >
            <SelectTrigger className="flex-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ADMIN">{roleLabels.ADMIN}</SelectItem>
              <SelectItem value="SUPERVISOR">{roleLabels.SUPERVISOR}</SelectItem>
              <SelectItem value="TECHNICIAN">{roleLabels.TECHNICIAN}</SelectItem>
              <SelectItem value="HR">{roleLabels.HR}</SelectItem>
              <SelectItem value="MANAGER">{roleLabels.MANAGER}</SelectItem>
            </SelectContent>
          </Select>
          <Button
            type="submit"
            size="sm"
            disabled={setRoleMutation.isPending}
            onClick={() => handleRoleChange(user.role)}
          >
            {setRoleMutation.isPending ? (
              <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              "Enregistrer"
            )}
          </Button>
        </div>
      </div>

      {/* Backup Admin Section */}
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-slate-300">
            Admin de secours
          </label>
          <Switch
            checked={user.isBackupAdmin}
            onCheckedChange={handleBackupAdminChange}
            disabled={setBackupAdminMutation.isPending}
          />
        </div>
      </div>

      {/* Permissions Section */}
      <div>
        <h4 className="text-sm font-medium text-slate-300 mb-3">Permissions</h4>
        {permissionsData ? (
          <PermissionsEditor
            userId={user.id}
            userRole={permissionsData.role}
            overrides={permissionsData.overrides}
          />
        ) : (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-slate-800 animate-pulse h-4 w-full rounded" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
