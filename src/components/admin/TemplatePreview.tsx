"use client";

import type { RouterOutputs } from "~/trpc/react";

type FullTemplateBlock = RouterOutputs["formTemplate"]["getById"]["blocks"][number];
// L'aperçu est aussi utilisé depuis l'éditeur de formulaire, dont les blocs n'incluent pas l'équipement
type TemplateBlock = Omit<FullTemplateBlock, "equipmentBlock"> & {
  equipmentBlock?: FullTemplateBlock["equipmentBlock"];
};
type CatalogItem = NonNullable<TemplateBlock["taskSection"]>["catalogItems"][number];

interface TemplatePreviewProps {
  blocks: TemplateBlock[];
  previewAnswers: Record<string, string>;
  onAnswerChange: (blockId: string, value: string) => void;
}

function isBlockVisible(block: TemplateBlock, previewAnswers: Record<string, string>): boolean {
  if (!block.conditionBlockId || !block.conditionValue) return true;
  return previewAnswers[block.conditionBlockId] === block.conditionValue;
}

export function TemplatePreview({ blocks, previewAnswers, onAnswerChange }: TemplatePreviewProps) {
  if (blocks.length === 0) {
    return (
      <div className="flex items-center justify-center h-40 text-slate-500 text-sm">
        Aucun bloc — ajoutez des blocs à gauche pour voir la prévisualisation.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {blocks.map((block) => {
        if (!isBlockVisible(block, previewAnswers)) return null;
        return <BlockPreview key={block.id} block={block} previewAnswers={previewAnswers} onAnswerChange={onAnswerChange} />;
      })}
    </div>
  );
}

interface BlockPreviewProps {
  block: TemplateBlock;
  previewAnswers: Record<string, string>;
  onAnswerChange: (blockId: string, value: string) => void;
}

function BlockPreview({ block, previewAnswers, onAnswerChange }: BlockPreviewProps) {
  const currentAnswer = previewAnswers[block.id] ?? "";

  if (block.type === "INFO_FIELD") {
    return (
      <div className="bg-slate-700 rounded p-3">
        <p className="text-sm text-slate-300">{block.label}</p>
      </div>
    );
  }

  if (block.type === "SUB_TEMPLATE") {
    return (
      <div className="border border-slate-600 rounded p-3 pl-5">
        <p className="text-xs text-slate-500 mb-1">Sous-formulaire</p>
        <p className="text-sm text-slate-300">{block.label}</p>
      </div>
    );
  }

  if (block.type === "TASK_SECTION") {
    const items = block.taskSection?.catalogItems ?? [];
    return (
      <div className="space-y-2">
        <p className="text-sm font-medium text-slate-200">
          {block.label}
          {block.isRequired && <span className="text-red-400 ml-1">*</span>}
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border border-slate-600 rounded">
            <thead>
              <tr className="bg-slate-700">
                <th className="text-left p-2 text-slate-300">Élément</th>
                <th className="p-2 text-slate-300">À faire</th>
                <th className="p-2 text-slate-300">Fait</th>
                <th className="p-2 text-slate-300">Configuré</th>
                <th className="p-2 text-slate-300">Testé</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-2 text-center text-slate-500">
                    Aucun élément sélectionné
                  </td>
                </tr>
              ) : (
                items.map((item: CatalogItem) => (
                  <tr key={item.id} className="border-t border-slate-700">
                    <td className="p-2 text-slate-300">{item.name}</td>
                    <td className="p-2 text-center"><input type="checkbox" disabled className="opacity-50" /></td>
                    <td className="p-2 text-center"><input type="checkbox" disabled className="opacity-50" /></td>
                    <td className="p-2 text-center"><input type="checkbox" disabled className="opacity-50" /></td>
                    <td className="p-2 text-center"><input type="checkbox" disabled className="opacity-50" /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (block.type === "EQUIPMENT") {
    const eq = block.equipmentBlock;
    return (
      <div className="bg-slate-700 rounded p-3">
        <p className="text-sm font-medium text-slate-200">
          {block.label}
        </p>
        <div className="mt-2 space-y-1 text-xs text-slate-400">
          <p>Bloc équipement</p>
          {eq?.requiresSerialNumber && <p>Numéro de série requis</p>}
          {eq?.requiresPurchasePrice && <p>Prix d'achat requis</p>}
          {eq?.defaultType && <p>Type par défaut: {eq.defaultType}</p>}
        </div>
        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2">
          <div className="space-y-1">
            <p className="text-xs text-slate-500">Type</p>
            <div className="bg-slate-700/50 rounded h-8" />
          </div>
          <div className="space-y-1">
            <p className="text-xs text-slate-500">Marque</p>
            <div className="bg-slate-700/50 rounded h-8" />
          </div>
          <div className="space-y-1">
            <p className="text-xs text-slate-500">Modèle</p>
            <div className="bg-slate-700/50 rounded h-8" />
          </div>
          {eq?.requiresSerialNumber && (
            <div className="space-y-1">
              <p className="text-xs text-slate-500">Numéro de série</p>
              <div className="bg-slate-700/50 rounded h-8" />
            </div>
          )}
          {eq?.requiresPurchasePrice && (
            <div className="space-y-1">
              <p className="text-xs text-slate-500">Prix d'achat</p>
              <div className="bg-slate-700/50 rounded h-8" />
            </div>
          )}
          <div className="col-span-2 space-y-1">
            <p className="text-xs text-slate-500">Notes</p>
            <div className="bg-slate-700/50 rounded h-16" />
          </div>
        </div>
      </div>
    );
  }

  // QUESTION type
  const q = block.question;
  const answerType = q?.answerType;
  const options = Array.isArray(q?.options) ? (q.options as string[]) : [];

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-slate-200">
        {block.label}
        {block.isRequired && <span className="text-red-400 ml-1">*</span>}
      </label>

      {answerType === "RADIO" && (
        <div className="space-y-1">
          {options.map((opt) => (
            <label key={opt} className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
              <input
                type="radio"
                name={block.id}
                value={opt}
                checked={currentAnswer === opt}
                onChange={() => onAnswerChange(block.id, opt)}
                className="accent-blue-500"
              />
              {opt}
            </label>
          ))}
          {options.length === 0 && (
            <p className="text-xs text-slate-500">Aucune option configurée</p>
          )}
        </div>
      )}

      {answerType === "DROPDOWN" && (
        <select
          value={currentAnswer}
          onChange={(e) => onAnswerChange(block.id, e.target.value)}
          className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-sm text-slate-200"
        >
          <option value="">— Sélectionnez —</option>
          {options.map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      )}

      {answerType === "MULTISELECT" && (
        <div className="space-y-1">
          {options.map((opt) => (
            <label key={opt} className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
              <input type="checkbox" value={opt} disabled className="opacity-50 accent-blue-500" />
              {opt}
            </label>
          ))}
          {options.length === 0 && (
            <p className="text-xs text-slate-500">Aucune option configurée</p>
          )}
        </div>
      )}

      {answerType === "TEXT" && (
        <input
          type="text"
          disabled
          placeholder={q?.placeholder ?? "Saisie libre…"}
          className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-sm text-slate-400 opacity-70"
        />
      )}

      {answerType === "DATE" && (
        <input
          type="date"
          disabled
          placeholder={q?.placeholder ?? ""}
          className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-sm text-slate-400 opacity-70"
        />
      )}

      {answerType === "AUTOCOMPLETE_EMPLOYEE" && (
        <div className="relative">
          <input
            type="text"
            disabled
            placeholder="Recherche employé…"
            className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-sm text-slate-400 opacity-70"
          />
          <p className="text-xs text-slate-500 mt-1">(Recherche employé)</p>
        </div>
      )}
    </div>
  );
}
