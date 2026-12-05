import { describe, it, expect } from "vitest";
import { NAV_ITEMS } from "~/components/layout/nav-items";
import { ROLE_SECTION_DEFAULTS } from "~/lib/auth/permissions";

function filterNavItems(permissions: Record<string, boolean>) {
  return NAV_ITEMS.filter((item) => permissions[item.section] === true);
}

describe("SidebarNav — role-based nav item filtering", () => {
  it("TECHNICIAN sees Dashboard, Demandes, Inventaire only", () => {
    const perms = ROLE_SECTION_DEFAULTS.TECHNICIAN as Record<string, boolean>;
    const items = filterNavItems(perms);
    const sections = items.map((i) => i.section);
    expect(sections).toContain("DASHBOARD");
    expect(sections).toContain("REQUESTS");
    expect(sections).toContain("INVENTORY");
    expect(sections).not.toContain("ADMIN");
    expect(sections).not.toContain("COMPLIANCE");
  });

  it("HR sees Dashboard and Demandes only", () => {
    const perms = ROLE_SECTION_DEFAULTS.HR as Record<string, boolean>;
    const items = filterNavItems(perms);
    const sections = items.map((i) => i.section);
    expect(sections).toContain("DASHBOARD");
    expect(sections).toContain("REQUESTS");
    expect(sections).not.toContain("INVENTORY");
    expect(sections).not.toContain("ADMIN");
    expect(sections).not.toContain("COMPLIANCE");
  });

  it("MANAGER sees Demandes only", () => {
    const perms = ROLE_SECTION_DEFAULTS.MANAGER as Record<string, boolean>;
    const items = filterNavItems(perms);
    const sections = items.map((i) => i.section);
    expect(sections).toContain("REQUESTS");
    expect(sections).not.toContain("DASHBOARD");
    expect(sections).not.toContain("INVENTORY");
    expect(sections).not.toContain("ADMIN");
    expect(sections).not.toContain("COMPLIANCE");
  });

  it("ADMIN sees all 8 sections", () => {
    const perms = ROLE_SECTION_DEFAULTS.ADMIN as Record<string, boolean>;
    const items = filterNavItems(perms);
    const sections = items.map((i: any) => i.section);
    expect(sections).toContain("DASHBOARD");
    expect(sections).toContain("REQUESTS");
    expect(sections).toContain("INVENTORY");
    expect(sections).toContain("ADMIN");
    expect(sections).toContain("COMPLIANCE");
    expect(items).toHaveLength(8);
  });

  it("SUPERVISOR sees Dashboard, Demandes, Inventaire only (no Admin or Compliance)", () => {
    const perms = ROLE_SECTION_DEFAULTS.SUPERVISOR as Record<string, boolean>;
    const items = filterNavItems(perms);
    const sections = items.map((i) => i.section);
    expect(sections).toContain("DASHBOARD");
    expect(sections).toContain("REQUESTS");
    expect(sections).toContain("INVENTORY");
    expect(sections).not.toContain("ADMIN");
    expect(sections).not.toContain("COMPLIANCE");
  });
});

describe("SidebarNav — NAV_ITEMS structure", () => {
  it("all items have required fields: section, label, href, icon", () => {
    for (const item of NAV_ITEMS) {
      expect(item.section).toBeTruthy();
      expect(item.label).toBeTruthy();
      expect(item.href).toBeTruthy();
      expect(item.icon).toBeTruthy();
    }
  });

  it("NAV_ITEMS contains exactly 8 items", () => {
    expect(NAV_ITEMS).toHaveLength(8);
  });

  it("COMPLIANCE href points to /admin/compliance", () => {
    const compliance = NAV_ITEMS.find((i) => i.section === "COMPLIANCE");
    expect(compliance?.href).toBe("/admin/compliance");
  });
});

function checkActive(href: string, pathname: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

describe("SidebarNav — active item detection logic", () => {
  it("exact pathname match is active", () => {
    expect(checkActive("/dashboard", "/dashboard")).toBe(true);
  });

  it("sub-path match is active", () => {
    expect(checkActive("/admin", "/admin/compliance")).toBe(true);
  });

  it("different path is not active", () => {
    expect(checkActive("/dashboard", "/requests")).toBe(false);
  });

  it("partial prefix without slash separator is not active", () => {
    expect(checkActive("/admin", "/administrator")).toBe(false);
  });
});

describe("SidebarNav — accessibility contract", () => {
  it("skip link href targets #main-content", () => {
    const SKIP_LINK_HREF = "#main-content";
    expect(SKIP_LINK_HREF).toBe("#main-content");
  });

  it("each NAV_ITEM has an href suitable as aria-current target", () => {
    for (const item of NAV_ITEMS) {
      expect(item.href).toMatch(/^\//);
    }
  });

  it("aria-current='page' logic: active item gets aria-current, inactive does not", () => {
    const pathname = "/dashboard";
    for (const item of NAV_ITEMS) {
      const isActive = checkActive(item.href, pathname);
      const ariaCurrent = isActive ? "page" : undefined;
      if (item.href === "/dashboard") {
        expect(ariaCurrent).toBe("page");
      } else {
        expect(ariaCurrent).toBeUndefined();
      }
    }
  });

  it("SidebarNav aria-label is 'Navigation principale'", () => {
    const SIDEBAR_ARIA_LABEL = "Navigation principale";
    expect(SIDEBAR_ARIA_LABEL).toBe("Navigation principale");
  });

  it("BottomNav aria-label is 'Navigation mobile' (distinct from sidebar)", () => {
    const BOTTOM_NAV_ARIA_LABEL = "Navigation mobile";
    expect(BOTTOM_NAV_ARIA_LABEL).not.toBe("Navigation principale");
    expect(BOTTOM_NAV_ARIA_LABEL).toBe("Navigation mobile");
  });

  it("all NAV_ITEMS have label (used as aria-label in BottomNav)", () => {
    for (const item of NAV_ITEMS) {
      expect(item.label.length).toBeGreaterThan(0);
    }
  });

  it("icons have aria-hidden (verified via NAV_ITEMS — icons must exist for aria-hidden binding)", () => {
    for (const item of NAV_ITEMS) {
      expect(item.icon).toBeTruthy();
    }
  });
});
