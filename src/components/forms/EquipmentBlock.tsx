"use client";

import { useState } from "react";
import { api } from "~/trpc/react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { toast } from "sonner";
import { Loader2, Edit, ExternalLink } from "lucide-react";
import { AssetTag } from "~/components/inventory/AssetTag";
import { InlineConfirm } from "~/components/requests/InlineConfirm";
import Link from "next/link";
import type { RouterOutputs } from "~/trpc/react";

type TemplateBlock = RouterOutputs["formTemplate"]["getById"]["blocks"][number];
type FormResponse = RouterOutputs["formResponse"]["getByRequest"][number];
type CatalogItemActive = RouterOutputs["catalogItem"]["getActive"][number];

interface EquipmentResponseValue {
  assetId: string;
  tag: string;
  type: string;
  brand: string;
  model: string;
  serialNumber?: string;
  purchasePrice?: number;
  notes?: string;
}

interface EquipmentBlockProps {
  block: TemplateBlock;
  requestId: string;
  existingResponse?: FormResponse;
}

export function EquipmentBlock({ block, requestId, existingResponse }: EquipmentBlockProps) {
  const responseValue = existingResponse?.value as EquipmentResponseValue | null;
  const [isEditing, setIsEditing] = useState(!responseValue?.assetId);

  // Form state
  const [type, setType] = useState(responseValue?.type ?? block.equipmentBlock?.defaultType ?? "");
  const [brand, setBrand] = useState(responseValue?.brand ?? "");
  const [model, setModel] = useState(responseValue?.model ?? "");
  const [serialNumber, setSerialNumber] = useState(responseValue?.serialNumber ?? "");
  const [purchasePrice, setPurchasePrice] = useState(responseValue?.purchasePrice?.toString() ?? "");
  const [notes, setNotes] = useState(responseValue?.notes ?? "");

  // Validation error state
  const [serialError, setSerialError] = useState("");

  // Queries
  const { data: equipmentItems } = api.catalogItem.getActive.useQuery(undefined, {
    enabled: block.type === "EQUIPMENT",
  });
  const equipmentCatalogItems = (equipmentItems ?? []).filter(
    (item: CatalogItemActive) => item.type === "EQUIPEMENT",
  );

  // Mutations
  const saveEquipmentMutation = api.formResponse.saveEquipment.useMutation({
    onSuccess: () => {
      toast.success("Équipement ajouté avec succès.");
      setIsEditing(false);
    },
    onError: (error) => {
      toast.error(error.message ?? "L'équipement n'a pas pu être ajouté.");
    },
  });

  const updateEquipmentMutation = api.formResponse.updateEquipment.useMutation({
    onSuccess: () => {
      toast.success("Équipement mis à jour avec succès.");
      setIsEditing(false);
    },
    onError: (error) => {
      toast.error(error.message ?? "L'équipement n'a pas pu être mis à jour.");
    },
  });

  const handleSubmit = () => {
    // Clear previous errors
    setSerialError("");

    // Validate serial number if required
    if (block.equipmentBlock?.requiresSerialNumber && !serialNumber.trim()) {
      setSerialError("Le numéro de série est requis.");
      return;
    }

    const data = {
      requestId,
      blockId: block.id,
      type: type.trim(),
      brand: brand.trim(),
      model: model.trim(),
      serialNumber: serialNumber.trim() || undefined,
      purchasePrice: purchasePrice ? Number(purchasePrice) : undefined,
      notes: notes.trim() || undefined,
    };

    if (responseValue?.assetId) {
      // Update existing equipment
      updateEquipmentMutation.mutate({
        ...data,
        assetId: responseValue.assetId,
      });
    } else {
      // Create new equipment
      saveEquipmentMutation.mutate(data);
    }
  };

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleCancel = () => {
    if (responseValue?.assetId) {
      setIsEditing(false);
      // Reset form to existing values
      setType(responseValue.type);
      setBrand(responseValue.brand);
      setModel(responseValue.model);
      setSerialNumber(responseValue.serialNumber ?? "");
      setPurchasePrice(responseValue.purchasePrice?.toString() ?? "");
      setNotes(responseValue.notes ?? "");
    } else {
      // Reset to defaults
      setType(block.equipmentBlock?.defaultType ?? "");
      setBrand("");
      setModel("");
      setSerialNumber("");
      setPurchasePrice("");
      setNotes("");
    }
    setSerialError("");
  };

  // Show read-only summary if asset exists
  if (responseValue?.assetId && !isEditing) {
    return (
      <div className="space-y-3 p-4 border border-slate-700 rounded-lg bg-slate-800/50">
        <div className="flex items-center justify-between">
          <h4 className="font-medium text-slate-200">{block.label}</h4>
          <InlineConfirm
            message="Modifier cet équipement mettra à jour l'actif en inventaire. Continuer ?"
            onConfirm={handleEdit}
          >
            <Button variant="outline" size="sm">
              <Edit className="w-3 h-3 mr-1" />
              Modifier
            </Button>
          </InlineConfirm>
        </div>
        
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <AssetTag tag={responseValue.tag} />
          </div>
          
          <div className="text-sm text-slate-300">
            <p><span className="font-medium">Type:</span> {responseValue.type}</p>
            <p><span className="font-medium">Marque:</span> {responseValue.brand}</p>
            <p><span className="font-medium">Modèle:</span> {responseValue.model}</p>
            {responseValue.serialNumber && (
              <p><span className="font-medium">N° de série:</span> {responseValue.serialNumber}</p>
            )}
          </div>

          <Link
            href={`/inventory?tag=${responseValue.tag}`}
            className="inline-flex items-center text-sm text-blue-400 hover:text-blue-300"
          >
            <ExternalLink className="w-3 h-3 mr-1" />
            Voir dans l'inventaire
          </Link>
        </div>
      </div>
    );
  }

  // Show input form
  return (
    <div className="space-y-3 p-4 border border-slate-700 rounded-lg bg-slate-800/50">
      <h4 className="font-medium text-slate-200">{block.label}</h4>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Type */}
        <div className="space-y-1">
          <Label htmlFor="equipment-type" className="text-xs">Type *</Label>
          <Select value={type} onValueChange={(val: string | null) => setType(val ?? "")}>
            <SelectTrigger className="h-8 text-sm">
              <SelectValue placeholder="Sélectionnez un type..." />
            </SelectTrigger>
            <SelectContent>
              {equipmentCatalogItems.map((item: CatalogItemActive) => (
                <SelectItem key={item.id} value={item.name}>{item.name}</SelectItem>
              ))}
              {equipmentCatalogItems.length === 0 && (
                <SelectItem value="__none__" disabled>Aucun équipement disponible</SelectItem>
              )}
            </SelectContent>
          </Select>
        </div>

        {/* Brand */}
        <div className="space-y-1">
          <Label htmlFor="equipment-brand" className="text-xs">Marque *</Label>
          <Input
            id="equipment-brand"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="Marque de l'équipement"
            className="h-8 text-sm"
          />
        </div>

        {/* Model */}
        <div className="space-y-1">
          <Label htmlFor="equipment-model" className="text-xs">Modèle *</Label>
          <Input
            id="equipment-model"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="Modèle de l'équipement"
            className="h-8 text-sm"
          />
        </div>

        {/* Serial Number */}
        {block.equipmentBlock?.requiresSerialNumber && (
          <div className="space-y-1">
            <Label htmlFor="equipment-serial" className="text-xs">
              Numéro de série {block.equipmentBlock.requiresSerialNumber && "*"}
            </Label>
            <Input
              id="equipment-serial"
              value={serialNumber}
              onChange={(e) => {
                setSerialNumber(e.target.value);
                setSerialError(""); // Clear error on change
              }}
              placeholder="Numéro de série"
              className="h-8 text-sm"
            />
            {serialError && (
              <p className="text-red-400 text-xs mt-1">{serialError}</p>
            )}
          </div>
        )}

        {/* Purchase Price */}
        {block.equipmentBlock?.requiresPurchasePrice && (
          <div className="space-y-1">
            <Label htmlFor="equipment-price" className="text-xs">Prix d'achat</Label>
            <Input
              id="equipment-price"
              type="number"
              step="0.01"
              value={purchasePrice}
              onChange={(e) => setPurchasePrice(e.target.value)}
              placeholder="0.00"
              className="h-8 text-sm"
            />
          </div>
        )}

        {/* Notes - spans full width */}
        <div className="space-y-1 md:col-span-2">
          <Label htmlFor="equipment-notes" className="text-xs">Notes</Label>
          <textarea
            id="equipment-notes"
            value={notes}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNotes(e.target.value)}
            placeholder="Notes supplémentaires..."
            className="w-full min-h-[60px] text-sm p-2 border border-slate-700 rounded-md bg-slate-800 text-slate-200 resize-none"
          />
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex gap-2 pt-2">
        <Button
          size="sm"
          onClick={handleSubmit}
          disabled={
            saveEquipmentMutation.isPending ||
            updateEquipmentMutation.isPending ||
            !type.trim() ||
            !brand.trim() ||
            !model.trim() ||
            (block.equipmentBlock?.requiresSerialNumber && !serialNumber.trim())
          }
          className="flex-1"
        >
          {(saveEquipmentMutation.isPending || updateEquipmentMutation.isPending) && (
            <Loader2 className="w-3 h-3 mr-2 animate-spin" />
          )}
          {responseValue?.assetId ? "Mettre à jour" : "Ajouter l'équipement"}
        </Button>

        {responseValue?.assetId && (
          <Button variant="outline" size="sm" onClick={handleCancel}>
            Annuler
          </Button>
        )}
      </div>
    </div>
  );
}
