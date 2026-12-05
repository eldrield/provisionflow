"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, Laptop, Phone, Tablet, Monitor } from "lucide-react";
import { api } from "~/trpc/react";
import { AssetTag } from "~/components/inventory/AssetTag";
import { EmployeeAssetType } from "~/server/db";

interface EmployeeEquipmentPanelProps {
  employeeId: string | null;
}

export function EmployeeEquipmentPanel({ employeeId }: EmployeeEquipmentPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const { data: employee } = api.employee.getByUserAccountId.useQuery(
    { userAccountId: employeeId! },
    { enabled: !!employeeId }
  );

  if (!employeeId || !employee) {
    return null;
  }

  // Group assets by type
  type EmpAsset = typeof employee.employeeAssets[number];
  const assetsByType: Record<string, EmpAsset[]> = {};
  for (const ea of employee.employeeAssets as EmpAsset[]) {
    if (!assetsByType[ea.assetType]) {
      assetsByType[ea.assetType] = [];
    }
    assetsByType[ea.assetType]!.push(ea);
  }

  const getAssetIcon = (type: EmployeeAssetType) => {
    switch (type) {
      case "LAPTOP":
        return <Laptop className="w-4 h-4" />;
      case "PHONE":
        return <Phone className="w-4 h-4" />;
      case "TABLET":
        return <Tablet className="w-4 h-4" />;
      case "OTHER":
        return <Monitor className="w-4 h-4" />;
      default:
        return <Monitor className="w-4 h-4" />;
    }
  };

  const getAssetTypeName = (type: EmployeeAssetType) => {
    switch (type) {
      case "LAPTOP":
        return "Laptop";
      case "PHONE":
        return "Téléphone";
      case "TABLET":
        return "Tablette";
      case "OTHER":
        return "Autre";
      default:
        return "Autre";
    }
  };

  return (
    <div className="mt-4 border border-slate-600 rounded-lg bg-slate-800">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-700 transition-colors"
      >
        <span className="font-medium text-slate-200">Équipement assigné</span>
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-400">
            {employee.employeeAssets.length} élément{employee.employeeAssets.length > 1 ? 's' : ''}
          </span>
          {isExpanded ? (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronRight className="w-4 h-4 text-slate-400" />
          )}
        </div>
      </button>

      {isExpanded && (
        <div className="px-4 py-3 border-t border-slate-600 space-y-4">
          {(Object.entries(assetsByType) as [string, EmpAsset[]][]).map(([type, assets]) => (
            <div key={type} className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-300">
                {getAssetIcon(type as EmployeeAssetType)}
                {getAssetTypeName(type as EmployeeAssetType)}
              </div>
              {assets.map((ea: EmpAsset) => (
                <div key={ea.assetId} className="ml-6 flex items-center gap-3 text-sm">
                  <AssetTag tag={ea.asset.tag} />
                  <div className="flex-1">
                    <span className="text-slate-200">
                      {ea.asset.make} {ea.asset.model}
                    </span>
                    {ea.asset.serialNumber && (
                      <span className="text-slate-400 ml-2">
                        S/N: {ea.asset.serialNumber}
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <span className="bg-slate-700 text-slate-400 text-xs px-2 py-0.5 rounded">
                      AD: —
                    </span>
                    <span className="bg-slate-700 text-slate-400 text-xs px-2 py-0.5 rounded">
                      RMM: —
                    </span>
                    <span className="bg-slate-700 text-slate-400 text-xs px-2 py-0.5 rounded">
                      Antivirus : —
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ))}

          {employee.employeeAssets.length === 0 && (
            <p className="text-slate-400 text-sm">Aucun équipement assigné</p>
          )}
        </div>
      )}
    </div>
  );
}
