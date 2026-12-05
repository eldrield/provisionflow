"use client";

import { api } from "~/trpc/react";
import { Switch } from "~/components/ui/switch";
import { Badge } from "~/components/ui/badge";
import { ROLE_SECTION_DEFAULTS } from "~/lib/auth/permissions";
import { toast } from "sonner";

interface PermissionsEditorProps {
  userId: string;
  userRole: string;
  overrides: { section: string; canAccess: boolean }[];
}

export function PermissionsEditor({ userId, userRole, overrides }: PermissionsEditorProps) {
  const utils = api.useUtils();

  const setPermissionMutation = api.user.setPermission.useMutation({
    onSuccess: () => {
      void utils.user.getPermissions.invalidate({ userId });
    },
    onError: (error) => {
      toast.error(error.message ?? "La permission n'a pas pu être mise à jour.");
    },
  });

  const handlePermissionChange = (section: string, canAccess: boolean) => {
    setPermissionMutation.mutate({
      userId,
      section: section as "REQUESTS" | "INVENTORY" | "DASHBOARD" | "ADMIN" | "COMPLIANCE",
      canAccess,
    });
  };

  const sectionLabels = {
    REQUESTS: "Demandes",
    INVENTORY: "Inventaire",
    DASHBOARD: "Tableau de bord",
    ADMIN: "Administration",
    COMPLIANCE: "Conformité",
  };

  const sections: (keyof typeof sectionLabels)[] = [
    "REQUESTS",
    "INVENTORY",
    "DASHBOARD",
    "ADMIN",
    "COMPLIANCE",
  ];

  return (
    <div className="space-y-3">
      {sections.map((section) => {
        const roleDefault = ROLE_SECTION_DEFAULTS[userRole as keyof typeof ROLE_SECTION_DEFAULTS]?.[section] ?? false;
        const override = overrides.find((o) => o.section === section);
        const effectiveValue = override !== undefined ? override.canAccess : roleDefault;
        const isOverride = override !== undefined && override.canAccess !== roleDefault;

        return (
          <div key={section} className="flex items-center justify-between">
            <div className="flex items-center gap-3 flex-1">
              <span className={`text-sm ${isOverride ? "text-blue-400" : "text-slate-400"}`}>
                {sectionLabels[section]}
              </span>
              <Badge variant="outline" className="text-xs">
                {roleDefault ? "Par défaut" : "Refusé"}
              </Badge>
            </div>
            <Switch
              checked={effectiveValue}
              onCheckedChange={(checked) => handlePermissionChange(section, checked)}
              disabled={setPermissionMutation.isPending}
            />
          </div>
        );
      })}
    </div>
  );
}
