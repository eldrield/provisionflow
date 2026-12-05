"use client";

import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { api } from "~/trpc/react";
import { toast } from "sonner";
import { Input } from "~/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { RadioGroup, RadioGroupItem, RadioGroupLabel } from "~/components/ui/radio-group";
import { EmployeeEquipmentPanel } from "~/components/forms/EmployeeEquipmentPanel";

interface QuestionBlockProps {
  block: {
    id: string;
    label: string;
    isRequired: boolean;
    question?: {
      answerType: string;
      // Colonne JSON en base : normalisée en tableau de chaînes ci-dessous
      options?: unknown;
      placeholder?: string | null;
    } | null;
  };
  requestId: string;
  initialValue?: unknown;
  onAnswerChange: (value: unknown) => void;
}

export function QuestionBlock({ block, requestId, initialValue, onAnswerChange }: QuestionBlockProps) {
  const [value, setValue] = useState<unknown>(initialValue ?? "");
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  // Debounced query for AUTOCOMPLETE_EMPLOYEE
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const { data: employees } = api.user.searchEmployees.useQuery(
    { query: debouncedQuery },
    { enabled: debouncedQuery.length > 0 },
  );

  const saveMutation = api.formResponse.save.useMutation({
    onError: () => toast.error("La réponse n'a pas pu être sauvegardée."),
  });

  function handleSave(newValue: unknown) {
    setValue(newValue);
    onAnswerChange(newValue);
    setSaving(true);
    saveMutation.mutate(
      { requestId, blockId: block.id, value: newValue },
      { onSettled: () => setSaving(false) },
    );
  }

  const renderError = () => {
    if (block.isRequired && (value === undefined || value === null || value === "")) {
      return <p className="text-red-400 text-xs mt-1">Ce champ est requis.</p>;
    }
    return null;
  };

  if (!block.question) {
    return null;
  }

  const { answerType, placeholder } = block.question;
  const options = Array.isArray(block.question.options)
    ? block.question.options.filter((o): o is string => typeof o === "string")
    : undefined;

  switch (answerType) {
    case "RADIO":
      return (
        <div className="space-y-3">
          <label className="text-slate-300 font-medium">
            {block.label}
            {block.isRequired && <span className="text-red-400 ml-1">*</span>}
          </label>
          <RadioGroup
            value={value as string}
            onValueChange={handleSave}
          >
            {options?.map((option) => (
              <div key={option} className="flex items-center space-x-2">
                <RadioGroupItem value={option} id={`${block.id}-${option}`} />
                <RadioGroupLabel htmlFor={`${block.id}-${option}`}>{option}</RadioGroupLabel>
              </div>
            ))}
          </RadioGroup>
          {saving && <Loader2 className="h-3 w-3 animate-spin inline ml-1" />}
          {renderError()}
        </div>
      );

    case "TEXT":
      return (
        <div className="space-y-2">
          <label className="text-slate-300 font-medium">
            {block.label}
            {block.isRequired && <span className="text-red-400 ml-1">*</span>}
          </label>
          <Input
            value={value as string}
            onChange={(e) => setValue(e.target.value)}
            onBlur={(e) => handleSave(e.target.value)}
            placeholder={placeholder ?? ""}
            className="bg-slate-700 border-slate-600 text-slate-300"
          />
          {saving && <Loader2 className="h-3 w-3 animate-spin inline ml-1" />}
          {renderError()}
        </div>
      );

    case "DATE":
      return (
        <div className="space-y-2">
          <label className="text-slate-300 font-medium">
            {block.label}
            {block.isRequired && <span className="text-red-400 ml-1">*</span>}
          </label>
          <Input
            type="date"
            value={value as string}
            onChange={(e) => setValue(e.target.value)}
            onBlur={(e) => handleSave(e.target.value)}
            className="bg-slate-700 border-slate-600 text-slate-300"
          />
          {saving && <Loader2 className="h-3 w-3 animate-spin inline ml-1" />}
          {renderError()}
        </div>
      );

    case "DROPDOWN":
      return (
        <div className="space-y-2">
          <label className="text-slate-300 font-medium">
            {block.label}
            {block.isRequired && <span className="text-red-400 ml-1">*</span>}
          </label>
          <Select value={value as string} onValueChange={handleSave}>
            <SelectTrigger className="bg-slate-700 border-slate-600 text-slate-300">
              <SelectValue placeholder={placeholder ?? "Sélectionnez une option"} />
            </SelectTrigger>
            <SelectContent>
              {options?.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {saving && <Loader2 className="h-3 w-3 animate-spin inline ml-1" />}
          {renderError()}
        </div>
      );

    case "MULTISELECT":
      return (
        <div className="space-y-3">
          <label className="text-slate-300 font-medium">
            {block.label}
            {block.isRequired && <span className="text-red-400 ml-1">*</span>}
          </label>
          <div className="space-y-2">
            {options?.map((option) => {
              const selectedValues = (value as string[]) ?? [];
              const isChecked = selectedValues.includes(option);
              
              return (
                <div key={option} className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id={`${block.id}-${option}`}
                    checked={isChecked}
                    onChange={(_e) => {
                      const newValues = isChecked
                        ? selectedValues.filter((v) => v !== option)
                        : [...selectedValues, option];
                      handleSave(newValues);
                    }}
                    className="h-4 w-4 accent-blue-500"
                  />
                  <label htmlFor={`${block.id}-${option}`} className="text-slate-300 text-sm">
                    {option}
                  </label>
                </div>
              );
            })}
          </div>
          {saving && <Loader2 className="h-3 w-3 animate-spin inline ml-1" />}
          {renderError()}
        </div>
      );

    case "AUTOCOMPLETE_EMPLOYEE":
      return (
        <div className="space-y-2">
          <label className="text-slate-300 font-medium">
            {block.label}
            {block.isRequired && <span className="text-red-400 ml-1">*</span>}
          </label>
          <div className="relative">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={placeholder ?? "Rechercher un employé..."}
              className="bg-slate-700 border-slate-600 text-slate-300"
            />
            {employees && employees.length > 0 && (
              <div className="absolute z-10 w-full mt-1 bg-slate-800 border border-slate-600 rounded-md shadow-lg max-h-40 overflow-y-auto">
                {employees.map((employee: { id: string; username: string; department: string | null }) => (
                  <div
                    key={employee.id}
                    className="px-3 py-2 hover:bg-slate-700 cursor-pointer text-slate-300"
                    onClick={() => {
                      handleSave(employee.id);
                      setQuery(`${employee.username} (${employee.department})`);
                    }}
                  >
                    <div className="font-medium">{employee.username}</div>
                    <div className="text-xs text-slate-400">{employee.department}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
          {saving && <Loader2 className="h-3 w-3 animate-spin inline ml-1" />}
          {renderError()}
          
          {/* Show employee equipment panel when an employee is selected */}
          {block.question?.answerType === "AUTOCOMPLETE_EMPLOYEE" && typeof value === "string" && value && (
            <EmployeeEquipmentPanel employeeId={value} />
          )}
        </div>
      );

    default:
      return (
        <div className="text-slate-400">
          Type de question non pris en charge: {answerType}
        </div>
      );
  }
}
