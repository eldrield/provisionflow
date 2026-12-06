"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "~/components/ui/button";

interface InlineConfirmProps {
  children: React.ReactNode;
  onConfirm: () => void;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  isPending?: boolean;
}

/**
 * Confirmation affichée à la place du bouton déclencheur (pas de fenêtre flottante).
 * L'ancienne version utilisait un Popover sans élément d'ancrage : la bibliothèque ne
 * pouvait pas le positionner et le laissait invisible (opacité 0, coin de l'écran).
 */
export function InlineConfirm({
  children,
  onConfirm,
  message = "Clôturer cette demande ? Cette action est irréversible.",
  confirmText = "Confirmer",
  cancelText = "Annuler",
  isPending = false,
}: InlineConfirmProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (!isOpen) {
    return (
      <div
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(true);
        }}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      role="alertdialog"
      aria-label={message}
      className="flex flex-wrap items-center gap-3 rounded-md border border-slate-700 bg-slate-900 p-3"
    >
      <p className="text-sm text-slate-200">{message}</p>
      <div className="ml-auto flex gap-2">
        <Button variant="outline" size="sm" onClick={() => setIsOpen(false)} className="h-8 text-xs">
          {cancelText}
        </Button>
        <Button
          size="sm"
          onClick={() => {
            onConfirm();
            setIsOpen(false);
          }}
          disabled={isPending}
          className="h-8 text-xs bg-blue-500 hover:bg-blue-600"
        >
          {isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : confirmText}
        </Button>
      </div>
    </div>
  );
}
