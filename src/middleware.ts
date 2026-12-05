import NextAuth from "next-auth";
import { authConfig } from "~/lib/auth/auth.config";

// Le middleware tourne dans l'Edge Runtime : on n'utilise que la configuration
// légère (lecture du jeton JWT), sans Prisma ni bcrypt, pour rester sous la
// limite de taille de Vercel.
export const { auth: middleware } = NextAuth(authConfig);

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|login|questionnaire).*)",
  ],
};
