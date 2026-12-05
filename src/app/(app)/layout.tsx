import { redirect } from "next/navigation";
import { auth } from "~/lib/auth";
import { SidebarNav } from "~/components/layout/SidebarNav";
import { NAV_ITEMS } from "~/components/layout/nav-items";
import { BottomNav } from "~/components/layout/BottomNav";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session) redirect("/login");

  const permissions = session.user.permissions as Record<string, boolean>;

  const filteredNavItems = NAV_ITEMS.filter(
    (item) => permissions[item.section] === true,
  );

  return (
    <div className="flex min-h-screen bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:rounded focus:bg-blue-500 focus:px-4 focus:py-2 focus:text-sm focus:text-white"
      >
        Aller au contenu principal
      </a>
      <div className="hidden md:block">
        <SidebarNav filteredNavItems={filteredNavItems} />
      </div>
      <BottomNav filteredNavItems={filteredNavItems} />
      <main id="main-content" className="flex-1 overflow-auto pb-16 md:pb-0">
        {children}
      </main>
    </div>
  );
}
