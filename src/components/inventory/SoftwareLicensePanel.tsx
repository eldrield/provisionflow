"use client";

import { useState } from "react";
import { toast } from "sonner";
import { api, type RouterOutputs } from "~/trpc/react";
import { InlineConfirm } from "~/components/requests/InlineConfirm";
import { maskLicenseKey } from "~/lib/license";

interface SoftwareLicensePanelProps {
  requestId: string;
  employeeId: string;
  requestType: "ONBOARDING" | "DEPARTURE";
}

type UnassignedLicense = RouterOutputs["license"]["getUnassigned"][number];
type EmployeeLicense = RouterOutputs["license"]["getByEmployee"][number];

export function SoftwareLicensePanel({
  requestId: _requestId,
  employeeId,
  requestType,
}: SoftwareLicensePanelProps) {
  const [pendingLicenseId, setPendingLicenseId] = useState<string | null>(null);

  // ONBOARDING mode: fetch unassigned licenses
  const { data: unassignedLicenses, isLoading: unassignedLoading } =
    api.license.getUnassigned.useQuery(
      undefined,
      { enabled: requestType === "ONBOARDING" },
    );

  // DEPARTURE mode: fetch licenses assigned to this employee
  const { data: employeeLicenses, isLoading: employeeLicensesLoading } =
    api.license.getByEmployee.useQuery(
      { employeeId },
      { enabled: requestType === "DEPARTURE" && !!employeeId },
    );

  const utils = api.useUtils();

  // ONBOARDING mode: assign mutation
  const assignMutation = api.license.assign.useMutation({
    onSuccess: async () => {
      toast.success("Licence assignée.");
      await utils.license.getUnassigned.invalidate();
      await utils.license.getAll.invalidate();
      setPendingLicenseId(null);
    },
    onError: (error: unknown) => {
      toast.error((error as { message: string }).message, { duration: 4000 });
      setPendingLicenseId(null);
    },
  });

  // DEPARTURE mode: revoke mutation
  const revokeMutation = api.license.revoke.useMutation({
    onSuccess: async () => {
      toast.success("Licence révoquée.");
      await utils.license.getByEmployee.invalidate({ employeeId });
      await utils.license.getAll.invalidate();
      await utils.license.getUnassigned.invalidate();
      setPendingLicenseId(null);
    },
    onError: (error: unknown) => {
      toast.error((error as { message: string }).message, { duration: 4000 });
      setPendingLicenseId(null);
    },
  });

  // Loading state
  if (unassignedLoading || employeeLicensesLoading) {
    return <div className="animate-pulse bg-slate-700 h-10 rounded" />;
  }

  // ONBOARDING mode: show assignable licenses
  if (requestType === "ONBOARDING") {
    if (!unassignedLicenses || unassignedLicenses.length === 0) {
      return (
        <p className="text-slate-400 text-sm">
          Aucune licence disponible.
        </p>
      );
    }

    return (
      <div className="space-y-2">
        {unassignedLicenses.map((license: UnassignedLicense) => (
          <div key={license.id} className="flex items-center justify-between p-3 bg-slate-800 rounded-lg">
            <div>
              <span className="text-slate-200 text-sm font-medium">{license.name}</span>
              {license.licenseKey && (
                <span className="text-slate-400 text-xs ml-2 font-mono">
                  {maskLicenseKey(license.licenseKey)}
                </span>
              )}
            </div>
            <InlineConfirm
              message={`Assigner "${license.name}" à cet employé ?`}
              onConfirm={() => {
                setPendingLicenseId(license.id);
                assignMutation.mutate({ licenseId: license.id, employeeId });
              }}
              confirmText="Assigner"
              cancelText="Annuler"
              isPending={assignMutation.isPending && pendingLicenseId === license.id}
            >
              <button className="text-sm text-blue-400 hover:text-blue-300 px-3 py-1 rounded border border-blue-800 hover:border-blue-600 transition-colors">
                {assignMutation.isPending && pendingLicenseId === license.id ? (
                  <div className="w-3 h-3 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                ) : (
                  "Assigner"
                )}
              </button>
            </InlineConfirm>
          </div>
        ))}
      </div>
    );
  }

  // DEPARTURE mode: show revokable licenses
  if (requestType === "DEPARTURE") {
    if (!employeeLicenses || employeeLicenses.length === 0) {
      return (
        <p className="text-slate-400 text-sm">
          Aucune licence assignée.
        </p>
      );
    }

    return (
      <div className="space-y-2">
        {employeeLicenses.map((license: EmployeeLicense) => (
          <div key={license.id} className="flex items-center justify-between p-3 bg-slate-800 rounded-lg">
            <div>
              <span className="text-slate-200 text-sm font-medium">{license.name}</span>
              {license.assignedAsset && (
                <span className="text-slate-400 text-xs ml-2">({license.assignedAsset.tag})</span>
              )}
            </div>
            <InlineConfirm
              message={`Révoquer "${license.name}" ? Cette licence sera de nouveau disponible.`}
              onConfirm={() => {
                setPendingLicenseId(license.id);
                revokeMutation.mutate({ licenseId: license.id });
              }}
              confirmText="Révoquer"
              cancelText="Annuler"
              isPending={revokeMutation.isPending && pendingLicenseId === license.id}
            >
              <button className="text-sm text-red-400 hover:text-red-300 px-3 py-1 rounded border border-red-800 hover:border-red-600 transition-colors">
                {revokeMutation.isPending && pendingLicenseId === license.id ? (
                  <div className="w-3 h-3 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                ) : (
                  "Révoquer"
                )}
              </button>
            </InlineConfirm>
          </div>
        ))}
      </div>
    );
  }

  // Fallback (should not be reached)
  return null;
}
