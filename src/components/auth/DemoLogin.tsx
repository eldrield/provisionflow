"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "~/lib/demo";

/** Connexion en un clic avec un compte de démonstration (affiché seulement en mode démo). */
export function DemoLogin() {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loginAs(username: string) {
    setPending(username);
    setError(null);
    const result = await signIn("credentials", { username, password: DEMO_PASSWORD, redirect: false });
    if (result?.error) {
      setError("Connexion impossible. La démo est peut-être en cours de réinitialisation, réessayez dans une minute.");
      setPending(null);
      return;
    }
    router.push("/"); // la page d'accueil redirige selon le rôle
  }

  return (
    <section className="w-full max-w-sm space-y-3 rounded-lg border border-border bg-card p-4" aria-labelledby="demo-title">
      <div className="space-y-1">
        <h2 id="demo-title" className="text-sm font-semibold text-foreground">
          Démo — choisissez un rôle
        </h2>
        <p className="text-xs text-muted-foreground">
          Données fictives (Groupe Boréal), réinitialisées chaque nuit. Chaque rôle voit une interface différente.
        </p>
      </div>
      <ul className="space-y-2">
        {DEMO_ACCOUNTS.map((a) => (
          <li key={a.username}>
            <button
              type="button"
              onClick={() => void loginAs(a.username)}
              disabled={pending !== null}
              className="w-full rounded-md border border-border px-3 py-2 text-left transition-colors hover:border-primary hover:bg-accent disabled:opacity-60"
            >
              <span className="block text-sm font-medium text-foreground">
                {pending === a.username ? "Connexion…" : a.label}
              </span>
              <span className="block text-xs text-muted-foreground">{a.description}</span>
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </section>
  );
}
