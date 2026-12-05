import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";

import { getPrismaClient } from "~/server/db";
import { env } from "~/env";
import { authConfig } from "./auth.config";
import { buildPermissions } from "./permissions";

class DeactivatedAccountError extends CredentialsSignin {
  code = "account_deactivated";
}

const prisma = getPrismaClient(env.DATABASE_URL);

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = z
          .object({
            username: z.string().min(1),
            password: z.string().min(1),
          })
          .safeParse(credentials);
        if (!parsed.success) return null;

        const DUMMY_PW_HASH = "$2a$10$M9q6H8z0G5s6N9e4r1t2uOG1YD9Kq1n3s4d5f6g7h8j9k0l1m2nO"; // random bcrypt hash

        const userAccount = await prisma.userAccount.findUnique({
          where: { username: parsed.data.username },
        });

        // Always perform bcrypt compare to mitigate username enumeration via timing attacks
        const passwordHashToCompare = userAccount?.passwordHash ?? DUMMY_PW_HASH;
        const valid = await bcrypt.compare(parsed.data.password, passwordHashToCompare);

        // Generic failure for wrong credentials (return null to prevent enumeration)
        if (!userAccount || !valid) return null;

        // Specific failure for deactivated accounts — thrown AFTER password confirmed valid
        if (!userAccount.isActive) {
          throw new DeactivatedAccountError();
        }

        // Update lastLoginAt on successful auth
        await prisma.userAccount.update({
          where: { id: userAccount.id },
          data: { lastLoginAt: new Date() },
        });

        return {
          id: userAccount.id,
          name: userAccount.username,
          role: userAccount.role,
          tenantId: userAccount.tenantId,
          isBackupAdmin: userAccount.isBackupAdmin,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role ?? "TECHNICIAN";
        token.tenantId = (user as { tenantId?: string }).tenantId ?? "";
        token.isBackupAdmin =
          (user as { isBackupAdmin?: boolean }).isBackupAdmin ?? false;

        // Load UserPermission overrides from DB — only on first sign-in
        const overrides = await prisma.userPermission.findMany({
          where: { userId: user.id as string },
          select: { section: true, canAccess: true },
        });
        token.permissions = buildPermissions(
          token.role as "ADMIN" | "SUPERVISOR" | "TECHNICIAN" | "HR" | "MANAGER",
          overrides,
        );
      }
      // On refresh: token fields already set — return as-is
      return token;
    },
    session({ session, token }) {
      return {
        ...session,
        user: {
          ...session.user,
          id: token.id as string,
          role: (token.role as string) ?? "TECHNICIAN",
          tenantId: (token.tenantId as string) ?? "",
          permissions: (token.permissions as Record<string, boolean>) ?? {},
          isBackupAdmin: (token.isBackupAdmin as boolean) ?? false,
        },
      };
    },
  },
});
