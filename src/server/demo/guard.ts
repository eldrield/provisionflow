import { TRPCError } from "@trpc/server";
import { DEMO_USERNAMES, isDemoMode } from "~/lib/demo";

type UserLookup = {
  userAccount: {
    findUnique: (args: { where: { id: string }; select: { username: true } }) => Promise<{ username: string } | null>;
  };
};

/**
 * En mode démo, empêche de modifier ou désactiver les comptes de démonstration
 * (sinon un visiteur pourrait bloquer la démo pour les suivants).
 * Hors mode démo, ne fait rien.
 */
export async function assertDemoAccountEditable(prisma: UserLookup, userId: string): Promise<void> {
  if (!isDemoMode()) return;
  const user = await prisma.userAccount.findUnique({ where: { id: userId }, select: { username: true } });
  if (user && DEMO_USERNAMES.has(user.username)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Les comptes de démonstration ne peuvent pas être modifiés. Créez un nouvel utilisateur pour tester cette fonction.",
    });
  }
}
