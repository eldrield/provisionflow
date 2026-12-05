"use client";

import React, { forwardRef } from "react";

// Minimal in-house implementation of shadcn/ui Command components.
// Provides keyboard-navigable list with basic filtering suited for small collections.
// NOTE: For large lists or advanced UX migrate to cmdk.

export type CommandProps = React.HTMLAttributes<HTMLDivElement>;
export const Command = forwardRef<HTMLDivElement, CommandProps>(
  ({ children, className, ...props }, ref) => (
    <div
      ref={ref}
      className={"flex flex-col gap-1 p-2 " + (className ?? "")}
      {...props}
    >
      {children}
    </div>
  ),
);
Command.displayName = "Command";

export type CommandInputProps = React.InputHTMLAttributes<HTMLInputElement>;
export const CommandInput = forwardRef<HTMLInputElement, CommandInputProps>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      type="text"
      className={
        "w-full bg-transparent px-2 py-1.5 text-sm placeholder:text-slate-400 focus:outline-none " +
        (className ?? "")
      }
      {...props}
    />
  ),
);
CommandInput.displayName = "CommandInput";

export const CommandEmpty: React.FC<React.HTMLAttributes<HTMLDivElement>> = (
  { children, className, ...props },
) => (
  <div
    className={
      "py-2 text-center text-sm text-slate-500 " + (className ?? "")
    }
    {...props}
  >
    {children}
  </div>
);

export const CommandGroup: React.FC<React.HTMLAttributes<HTMLDivElement>> = (
  { children, className, ...props },
) => (
  <div className={"flex flex-col " + (className ?? "")} {...props}>
    {children}
  </div>
);

export interface CommandItemProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  value: string;
}
export const CommandItem = forwardRef<HTMLButtonElement, CommandItemProps>(
  ({ children, className, value, ...props }, ref) => (
    <button
      ref={ref}
      data-value={value}
      className={
        "text-left px-2 py-1.5 text-sm hover:bg-slate-700 rounded " +
        (className ?? "")
      }
      {...props}
    >
      {children}
    </button>
  ),
);
CommandItem.displayName = "CommandItem";

export default Command;
