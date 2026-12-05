"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "~/components/ui/button";
import {
  Popover,
  PopoverContent,
} from "~/components/ui/popover";

interface InlineConfirmProps {
  children: React.ReactNode;
  onConfirm: () => void;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  isPending?: boolean;
}

export function InlineConfirm({
  children,
  onConfirm,
  message = "Clôturer cette demande ? Cette action est irréversible.",
  confirmText = "Confirmer",
  cancelText = "Annuler",
  isPending = false,
}: InlineConfirmProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleConfirm = () => {
    onConfirm();
    setIsOpen(false);
  };

  const handleCancel = () => {
    setIsOpen(false);
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <div onClick={(e) => {
        e.stopPropagation();
        setIsOpen(true);
      }}>
        {children}
      </div>
      <PopoverContent className="w-auto p-4" align="end">
        <div className="space-y-3">
          <p className="text-sm text-slate-200">{message}</p>
          <div className="flex gap-2 justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCancel}
              className="h-8 text-xs"
            >
              {cancelText}
            </Button>
            <Button
              size="sm"
              onClick={handleConfirm}
              disabled={isPending}
              className="h-8 text-xs bg-blue-500 hover:bg-blue-600"
            >
              {isPending ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                confirmText
              )}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
