"use client";

import { useState } from "react";
import { api } from "~/trpc/react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { toast } from "sonner";
import { Loader2, Plus, X } from "lucide-react";
import type { RouterOutputs } from "~/trpc/react";

type TemplateBlock = RouterOutputs["formTemplate"]["getById"]["blocks"][number];
type CatalogItemActive = RouterOutputs["catalogItem"]["getActive"][number];
type FormTemplateRow = RouterOutputs["formTemplate"]["getAll"][number];

interface BlockConfigPanelProps {
  block: TemplateBlock;
  templateId: string;
  onClose: () => void;
  onSaved: () => void;
}

type FormAnswerType = "RADIO" | "TEXT" | "AUTOCOMPLETE_EMPLOYEE" | "DROPDOWN" | "MULTISELECT" | "DATE";

const ANSWER_TYPE_LABELS: Record<FormAnswerType, string> = {
  RADIO: "Boutons radio",
  TEXT: "Texte libre",
  AUTOCOMPLETE_EMPLOYEE: "Recherche employé",
  DROPDOWN: "Liste déroulante",
  MULTISELECT: "Sélection multiple",
  DATE: "Date",
};

const OPTIONS_TYPES: FormAnswerType[] = ["RADIO", "DROPDOWN", "MULTISELECT"];
const PLACEHOLDER_TYPES: FormAnswerType[] = ["TEXT", "DATE"];

export function BlockConfigPanel({ block, templateId, onClose, onSaved }: BlockConfigPanelProps) {
  const [label, setLabel] = useState(block.label);
  const [isRequired, setIsRequired] = useState(block.isRequired);

  // QUESTION fields
  const [answerType, setAnswerType] = useState<FormAnswerType>(
    (block.question?.answerType as FormAnswerType) ?? "TEXT"
  );
  const [options, setOptions] = useState<string[]>(
    Array.isArray(block.question?.options) ? (block.question.options as string[]) : []
  );
  const [newOption, setNewOption] = useState("");
  const [placeholder, setPlaceholder] = useState(block.question?.placeholder ?? "");

  // TASK_SECTION fields
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>(
    block.taskSection?.catalogItems.map((i: { id: string }) => i.id) ?? []
  );

  // SUB_TEMPLATE fields
  const [subTemplateId, setSubTemplateId] = useState<string>(block.subTemplateId ?? "");

  // EQUIPMENT fields
  const [requiresSerialNumber, setRequiresSerialNumber] = useState(
    block.equipmentBlock?.requiresSerialNumber ?? true,
  );
  const [requiresPurchasePrice, setRequiresPurchasePrice] = useState(
    block.equipmentBlock?.requiresPurchasePrice ?? false,
  );
  const [defaultEquipmentType, setDefaultEquipmentType] = useState<string>(
    block.equipmentBlock?.defaultType ?? "",
  );

  // CONDITION fields
  const [conditionEnabled, setConditionEnabled] = useState(!!block.conditionBlockId);
  const [conditionBlockId, setConditionBlockId] = useState<string>(block.conditionBlockId ?? "");
  const [conditionValue, setConditionValue] = useState(block.conditionValue ?? "");

  const { data: catalogItems } = api.catalogItem.getActive.useQuery(undefined, {
    enabled: block.type === "TASK_SECTION",
  });

  const { data: equipmentItems } = api.catalogItem.getActive.useQuery(
    undefined,
    {
      enabled: block.type === "EQUIPMENT",
    },
  );
  const equipmentCatalogItems = (equipmentItems ?? []).filter(
    (item: CatalogItemActive) => item.type === "EQUIPEMENT",
  );

  const { data: allTemplates } = api.formTemplate.getAll.useQuery(undefined, {
    enabled: block.type === "SUB_TEMPLATE",
  });

  const { data: templateData } = api.formTemplate.getById.useQuery(
    { id: templateId },
    { enabled: conditionEnabled }
  );

  const updateMutation = api.formTemplate.updateBlock.useMutation({
    onSuccess: () => {
      toast.success("Bloc mis à jour.");
      onSaved();
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const setConditionMutation = api.formTemplate.setBlockCondition.useMutation({
    onSuccess: () => {
      toast.success("Condition sauvegardée.");
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const handleAddOption = () => {
    const trimmed = newOption.trim();
    if (!trimmed || options.includes(trimmed)) return;
    setOptions([...options, trimmed]);
    setNewOption("");
  };

  const handleRemoveOption = (opt: string) => {
    setOptions(options.filter((o) => o !== opt));
  };

  const handleSave = () => {
    const payload: Parameters<typeof updateMutation.mutate>[0] = {
      blockId: block.id,
      label: label.trim() || undefined,
      isRequired: block.type !== "INFO_FIELD" && block.type !== "EQUIPMENT" ? isRequired : false,
    };

    if (block.type === "QUESTION") {
      payload.question = {
        answerType,
        options: OPTIONS_TYPES.includes(answerType) ? options : undefined,
        placeholder: PLACEHOLDER_TYPES.includes(answerType) ? (placeholder || null) : null,
      };
    }

    if (block.type === "TASK_SECTION") {
      payload.catalogItemIds = selectedItemIds;
    }

    if (block.type === "SUB_TEMPLATE") {
      payload.subTemplateId = subTemplateId || null;
    }

    if (block.type === "EQUIPMENT") {
      payload.equipment = {
        requiresSerialNumber,
        requiresPurchasePrice,
        defaultType: defaultEquipmentType || undefined,
      };
    }

    updateMutation.mutate(payload);
  };

  const handleSaveCondition = () => {
    setConditionMutation.mutate({
      blockId: block.id,
      conditionBlockId: conditionEnabled && conditionBlockId ? conditionBlockId : null,
      conditionValue: conditionEnabled && conditionValue ? conditionValue : null,
    });
  };

  const availableConditionBlocks = (templateData?.blocks ?? []).filter(
    (b: TemplateBlock) => b.type === "QUESTION" && b.order < block.order
  );

  const activeTemplates = (allTemplates ?? []).filter((t: FormTemplateRow) => t.isActive && t.id !== templateId);

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-lg p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-200">
          Configuration du bloc
          <span className="ml-2 text-xs text-slate-400">[{block.type}]</span>
        </h3>
        <Button variant="ghost" size="sm" onClick={onClose}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      {/* Label */}
      <div className="space-y-1">
        <Label htmlFor="block-label" className="text-xs">Label *</Label>
        <Input
          id="block-label"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          className="h-8 text-sm"
        />
      </div>

      {/* isRequired (not for INFO_FIELD or EQUIPMENT) */}
      {block.type !== "INFO_FIELD" && block.type !== "EQUIPMENT" && (
        <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={isRequired}
            onChange={(e) => setIsRequired(e.target.checked)}
            className="accent-blue-500"
          />
          Champ obligatoire
        </label>
      )}

      {/* QUESTION config */}
      {block.type === "QUESTION" && (
        <div className="space-y-3">
          <div className="space-y-1">
            <Label className="text-xs">Type de réponse</Label>
            <Select value={answerType} onValueChange={(v) => setAnswerType(v as FormAnswerType)}>
              <SelectTrigger className="h-8 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(ANSWER_TYPE_LABELS) as FormAnswerType[]).map((t) => (
                  <SelectItem key={t} value={t}>{ANSWER_TYPE_LABELS[t]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {OPTIONS_TYPES.includes(answerType) && (
            <div className="space-y-1">
              <Label className="text-xs">Options</Label>
              <div className="space-y-1">
                {options.map((opt) => (
                  <div key={opt} className="flex items-center gap-1">
                    <span className="flex-1 text-xs text-slate-300 bg-slate-700 px-2 py-1 rounded">{opt}</span>
                    <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => handleRemoveOption(opt)}>
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                ))}
              </div>
              <div className="flex gap-1">
                <Input
                  value={newOption}
                  onChange={(e) => setNewOption(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddOption())}
                  placeholder="Nouvelle option"
                  className="h-7 text-xs"
                />
                <Button variant="ghost" size="sm" className="h-7 px-2" onClick={handleAddOption}>
                  <Plus className="w-3 h-3" />
                </Button>
              </div>
            </div>
          )}

          {PLACEHOLDER_TYPES.includes(answerType) && (
            <div className="space-y-1">
              <Label className="text-xs">Placeholder</Label>
              <Input
                value={placeholder}
                onChange={(e) => setPlaceholder(e.target.value)}
                placeholder="Texte indicatif (optionnel)"
                className="h-8 text-sm"
              />
            </div>
          )}
        </div>
      )}

      {/* TASK_SECTION config */}
      {block.type === "TASK_SECTION" && (
        <div className="space-y-2">
          <Label className="text-xs">Éléments du catalogue</Label>
          {(catalogItems ?? []).length === 0 ? (
            <p className="text-xs text-slate-500">Aucun élément actif disponible.</p>
          ) : (
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {(catalogItems ?? []).map((item: CatalogItemActive) => (
                <label key={item.id} className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedItemIds.includes(item.id)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedItemIds([...selectedItemIds, item.id]);
                      } else {
                        setSelectedItemIds(selectedItemIds.filter((id) => id !== item.id));
                      }
                    }}
                    className="accent-blue-500"
                  />
                  <span>{item.name}</span>
                  <span className="text-slate-500">[{item.type}]</span>
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB_TEMPLATE config */}
      {block.type === "SUB_TEMPLATE" && (
        <div className="space-y-1">
          <Label className="text-xs">Sous-template</Label>
          <Select value={subTemplateId} onValueChange={(v) => setSubTemplateId(v ?? "")}>
            <SelectTrigger className="h-8 text-sm">
              <SelectValue placeholder="Sélectionnez un template…" />
            </SelectTrigger>
            <SelectContent>
              {activeTemplates.map((t: FormTemplateRow) => (
                <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
              ))}
              {activeTemplates.length === 0 && (
                <SelectItem value="__none__" disabled>Aucun template actif disponible</SelectItem>
              )}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* EQUIPMENT config */}
      {block.type === "EQUIPMENT" && (
        <div className="space-y-3">
          <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={requiresSerialNumber}
              onChange={(e) => setRequiresSerialNumber(e.target.checked)}
              className="accent-blue-500"
            />
            Numéro de série obligatoire
          </label>
          
          <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={requiresPurchasePrice}
              onChange={(e) => setRequiresPurchasePrice(e.target.checked)}
              className="accent-blue-500"
            />
            Prix d'achat requis
          </label>

          <div className="space-y-1">
            <Label className="text-xs">Type par défaut</Label>
            <Select 
              value={defaultEquipmentType} 
              onValueChange={(val: string | null) => setDefaultEquipmentType(val ?? "")}
            >
              <SelectTrigger className="h-8 text-sm">
                <SelectValue placeholder="Aucun (laissé au choix)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Aucun (laissé au choix)</SelectItem>
                {equipmentCatalogItems.map((item: CatalogItemActive) => (
                  <SelectItem key={item.id} value={item.name}>{item.name}</SelectItem>
                ))}
                {equipmentCatalogItems.length === 0 && (
                  <SelectItem value="__none__" disabled>Aucun équipement disponible</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* Save button */}
      <Button size="sm" onClick={handleSave} disabled={updateMutation.isPending} className="w-full">
        {updateMutation.isPending && <Loader2 className="w-3 h-3 mr-2 animate-spin" />}
        Sauvegarder
      </Button>

      {/* Condition section */}
      <div className="border-t border-slate-700 pt-3 space-y-2">
        <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={conditionEnabled}
            onChange={(e) => setConditionEnabled(e.target.checked)}
            className="accent-blue-500"
          />
          Afficher si…
        </label>

        {conditionEnabled && (
          <div className="space-y-2 pl-4">
            <div className="space-y-1">
              <Label className="text-xs">Bloc conditionnel (QUESTION)</Label>
              <Select value={conditionBlockId} onValueChange={(v) => setConditionBlockId(v ?? "")}>
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue placeholder="Sélectionnez un bloc…" />
                </SelectTrigger>
                <SelectContent>
                  {availableConditionBlocks.map((b: TemplateBlock) => (
                    <SelectItem key={b.id} value={b.id}>{b.label} (ordre {b.order})</SelectItem>
                  ))}
                  {availableConditionBlocks.length === 0 && (
                    <SelectItem value="__none__" disabled>Aucun bloc QUESTION précédent</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Valeur attendue</Label>
              <Input
                value={conditionValue}
                onChange={(e) => setConditionValue(e.target.value)}
                placeholder="Valeur exacte de la réponse"
                className="h-8 text-sm"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSaveCondition}
              disabled={setConditionMutation.isPending}
              className="h-7 text-xs"
            >
              {setConditionMutation.isPending && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}
              Sauvegarder la condition
            </Button>
          </div>
        )}

        {conditionEnabled && !conditionBlockId && (
          <p className="text-xs text-slate-500 pl-4">
            Désactivez la condition ou sélectionnez un bloc pour sauvegarder.
          </p>
        )}
      </div>
    </div>
  );
}
