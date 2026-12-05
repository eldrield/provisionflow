import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface JWT {
    id?: string;
    role?: "ADMIN" | "SUPERVISOR" | "TECHNICIAN" | "HR" | "MANAGER";
    tenantId?: string;
    isBackupAdmin?: boolean;
    permissions?: Record<string, boolean>;
  }
  interface Session {
    user: {
      id: string;
      role: "ADMIN" | "SUPERVISOR" | "TECHNICIAN" | "HR" | "MANAGER";
      tenantId: string;
      permissions: Record<string, boolean>;
      isBackupAdmin: boolean;
    } & DefaultSession["user"];
  }
}
