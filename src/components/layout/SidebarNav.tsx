"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  Server,
  Settings,
  ShieldCheck,
  Building2,
  Library,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "~/lib/utils";
import { type NavItem, NAV_ITEMS } from "~/components/layout/nav-items";

export { NAV_ITEMS };
export type { NavItem };

// Map icon name strings to actual Lucide components
const ICON_MAP: Record<string, LucideIcon> = {
  LayoutDashboard,
  ClipboardList,
  Server,
  Settings,
  ShieldCheck,
  Building2,
  Library,
};

export function SidebarNav({
  filteredNavItems,
}: {
  filteredNavItems: NavItem[];
}) {
  const pathname = usePathname();

  const isActive = (item: NavItem) =>
    item.exactMatch
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(item.href + "/");

  return (
    <nav
      className="group/sidebar relative flex h-screen w-12 flex-col overflow-hidden border-r border-border bg-card transition-[width] duration-200 ease-in-out lg:hover:w-[162px] motion-reduce:transition-none"
      aria-label="Navigation principale"
    >
      <div className="flex flex-1 flex-col gap-1 px-1 py-3">
        {filteredNavItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(item) ? "page" : undefined}
            className={cn(
              "flex h-11 items-center gap-3 rounded-md px-3",
              "ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2",
              isActive(item)
                ? "bg-[#1e3a5f] text-blue-400"
                : "text-slate-500 hover:bg-slate-800 hover:text-slate-200",
            )}
          >
            {(() => {
              const IconComponent = ICON_MAP[item.icon];
              if (!IconComponent) return null;
              return <IconComponent className="h-5 w-5 shrink-0" aria-hidden="true" />;
            })()}
            <span className="overflow-hidden whitespace-nowrap text-sm font-medium opacity-0 transition-opacity duration-200 group-hover/sidebar:opacity-100 motion-reduce:transition-none [nav:hover_&]:opacity-100">
              {item.label}
            </span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
