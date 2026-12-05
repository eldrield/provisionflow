"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  Server,
  Settings,
  ShieldCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "~/lib/utils";
import type { NavItem } from "~/components/layout/nav-items";

// Map icon name strings to actual Lucide components
const ICON_MAP: Record<string, LucideIcon> = {
  LayoutDashboard,
  ClipboardList,
  Server,
  Settings,
  ShieldCheck,
};

export function BottomNav({
  filteredNavItems,
}: {
  filteredNavItems: NavItem[];
}) {
  const pathname = usePathname();

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 flex h-16 items-center justify-around border-t border-border bg-card lg:hidden"
      aria-label="Navigation mobile"
    >
      {filteredNavItems.map((item) => {
        const isActive =
          pathname === item.href || pathname.startsWith(item.href + "/");
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            aria-label={item.label}
            className={cn(
              "flex h-11 w-11 items-center justify-center rounded-md",
              "ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2",
              isActive
                ? "text-blue-400"
                : "text-slate-500 hover:text-slate-200",
            )}
          >
            {(() => {
              const IconComponent = ICON_MAP[item.icon];
              if (!IconComponent) return null;
              return <IconComponent className="h-5 w-5" aria-hidden="true" />;
            })()}
          </Link>
        );
      })}
    </nav>
  );
}
