type Section = "REQUESTS" | "INVENTORY" | "DASHBOARD" | "ADMIN" | "COMPLIANCE";

export interface NavItem {
  section: Section;
  label: string;
  href: string;
  icon: string; // Lucide icon name string, e.g. "LayoutDashboard"
  exactMatch?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  {
    section: "DASHBOARD",
    label: "Dashboard",
    href: "/dashboard",
    icon: "LayoutDashboard",
  },
  {
    section: "REQUESTS",
    label: "Demandes",
    href: "/requests",
    icon: "ClipboardList",
  },
  {
    section: "INVENTORY",
    label: "Inventaire",
    href: "/inventory",
    icon: "Server",
  },
  { section: "ADMIN", label: "Admin", href: "/admin", icon: "Settings", exactMatch: true },
  {
    section: "ADMIN",
    label: "Départements",
    href: "/admin/departments",
    icon: "Building2",
  },
  {
    section: "ADMIN",
    label: "Formulaires",
    href: "/admin/formulaires",
    icon: "Library",
  },
  {
    section: "ADMIN",
    label: "Paramètres",
    href: "/admin/settings",
    icon: "Settings",
  },
  {
    section: "COMPLIANCE",
    label: "Conformité",
    href: "/admin/compliance",
    icon: "ShieldCheck",
  },
];
