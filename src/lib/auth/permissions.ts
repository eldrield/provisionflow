type Role = "ADMIN" | "SUPERVISOR" | "TECHNICIAN" | "HR" | "MANAGER";
type Section = "REQUESTS" | "INVENTORY" | "DASHBOARD" | "ADMIN" | "COMPLIANCE";

export const ROLE_SECTION_DEFAULTS: Record<Role, Record<Section, boolean>> = {
  ADMIN:      { REQUESTS: true,  INVENTORY: true,  DASHBOARD: true,  ADMIN: true,  COMPLIANCE: true  },
  SUPERVISOR: { REQUESTS: true,  INVENTORY: true,  DASHBOARD: true,  ADMIN: false, COMPLIANCE: false },
  TECHNICIAN: { REQUESTS: true,  INVENTORY: true,  DASHBOARD: true,  ADMIN: false, COMPLIANCE: false },
  HR:         { REQUESTS: true,  INVENTORY: false, DASHBOARD: true,  ADMIN: false, COMPLIANCE: false },
  MANAGER:    { REQUESTS: true,  INVENTORY: false, DASHBOARD: false, ADMIN: false, COMPLIANCE: false },
};

export function buildPermissions(
  role: Role,
  overrides: { section: Section; canAccess: boolean }[],
): Record<string, boolean> {
  const roleDefaults = ROLE_SECTION_DEFAULTS[role];
  if (!roleDefaults) {
    throw new Error(`Unknown role: ${role}`);
  }
  const defaults = { ...roleDefaults };
  for (const override of overrides) {
    defaults[override.section] = override.canAccess;
  }
  return defaults as Record<string, boolean>;
}
