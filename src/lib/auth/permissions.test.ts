import { describe, it, expect } from "vitest";
import { ROLE_SECTION_DEFAULTS, buildPermissions } from "~/lib/auth/permissions";

type Section = "REQUESTS" | "INVENTORY" | "DASHBOARD" | "ADMIN" | "COMPLIANCE";

const ALL_SECTIONS: Section[] = ["REQUESTS", "INVENTORY", "DASHBOARD", "ADMIN", "COMPLIANCE"];

describe("ROLE_SECTION_DEFAULTS", () => {
  it("ADMIN has all sections true", () => {
    for (const section of ALL_SECTIONS) {
      expect(ROLE_SECTION_DEFAULTS.ADMIN[section]).toBe(true);
    }
  });

  it("SUPERVISOR has correct defaults", () => {
    expect(ROLE_SECTION_DEFAULTS.SUPERVISOR).toEqual({
      REQUESTS: true,
      INVENTORY: true,
      DASHBOARD: true,
      ADMIN: false,
      COMPLIANCE: false,
    });
  });

  it("TECHNICIAN has correct defaults", () => {
    expect(ROLE_SECTION_DEFAULTS.TECHNICIAN).toEqual({
      REQUESTS: true,
      INVENTORY: true,
      DASHBOARD: true,
      ADMIN: false,
      COMPLIANCE: false,
    });
  });

  it("HR has correct defaults", () => {
    expect(ROLE_SECTION_DEFAULTS.HR).toEqual({
      REQUESTS: true,
      INVENTORY: false,
      DASHBOARD: true,
      ADMIN: false,
      COMPLIANCE: false,
    });
  });

  it("MANAGER has correct defaults", () => {
    expect(ROLE_SECTION_DEFAULTS.MANAGER).toEqual({
      REQUESTS: true,
      INVENTORY: false,
      DASHBOARD: false,
      ADMIN: false,
      COMPLIANCE: false,
    });
  });
});

describe("buildPermissions", () => {
  it("returns role defaults when no overrides", () => {
    const result = buildPermissions("TECHNICIAN", []);
    expect(result).toEqual({
      REQUESTS: true,
      INVENTORY: true,
      DASHBOARD: true,
      ADMIN: false,
      COMPLIANCE: false,
    });
  });

  it("override canAccess: false takes precedence over role default true", () => {
    const result = buildPermissions("TECHNICIAN", [
      { section: "INVENTORY", canAccess: false },
    ]);
    expect(result.INVENTORY).toBe(false);
    expect(result.REQUESTS).toBe(true);
    expect(result.DASHBOARD).toBe(true);
  });

  it("override canAccess: true takes precedence over role default false", () => {
    const result = buildPermissions("HR", [
      { section: "INVENTORY", canAccess: true },
    ]);
    expect(result.INVENTORY).toBe(true);
    expect(result.REQUESTS).toBe(true);
  });

  it("multiple overrides are all applied", () => {
    const result = buildPermissions("ADMIN", [
      { section: "REQUESTS", canAccess: false },
      { section: "COMPLIANCE", canAccess: false },
    ]);
    expect(result.REQUESTS).toBe(false);
    expect(result.COMPLIANCE).toBe(false);
    expect(result.INVENTORY).toBe(true);
    expect(result.DASHBOARD).toBe(true);
    expect(result.ADMIN).toBe(true);
  });

  it("ADMIN defaults all sections true with no overrides", () => {
    const result = buildPermissions("ADMIN", []);
    for (const section of ALL_SECTIONS) {
      expect(result[section]).toBe(true);
    }
  });

  it("does not mutate the ROLE_SECTION_DEFAULTS object", () => {
    const before = { ...ROLE_SECTION_DEFAULTS.HR };
    buildPermissions("HR", [{ section: "INVENTORY", canAccess: true }]);
    expect(ROLE_SECTION_DEFAULTS.HR).toEqual(before);
  });

  it("MANAGER with DASHBOARD override: true", () => {
    const result = buildPermissions("MANAGER", [
      { section: "DASHBOARD", canAccess: true },
    ]);
    expect(result.DASHBOARD).toBe(true);
    expect(result.REQUESTS).toBe(true);
    expect(result.INVENTORY).toBe(false);
  });

  it("SUPERVISOR with COMPLIANCE override: true takes precedence over role default false", () => {
    const result = buildPermissions("SUPERVISOR", [
      { section: "COMPLIANCE", canAccess: true },
    ]);
    expect(result.COMPLIANCE).toBe(true);
    expect(result.REQUESTS).toBe(true);
    expect(result.INVENTORY).toBe(true);
    expect(result.DASHBOARD).toBe(true);
    expect(result.ADMIN).toBe(false);
  });

  it("throws for unknown role", () => {
    expect(() =>
      buildPermissions("SUPERADMIN" as "ADMIN", []),
    ).toThrow("Unknown role: SUPERADMIN");
  });
});
