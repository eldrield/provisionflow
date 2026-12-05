import { redirect } from "next/navigation";
import { auth } from "~/lib/auth";
import { LoginForm } from "~/components/auth/LoginForm";
import { DemoLogin } from "~/components/auth/DemoLogin";
import { isDemoModeClient } from "~/lib/demo";

export default async function LoginPage() {
  const session = await auth();
  if (session) {
    redirect("/");
  }

  const demo = isDemoModeClient();

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-2xl font-bold text-foreground">ProvisionFlow</h1>
        <p className="text-sm text-muted-foreground">
          {demo
            ? "Arrivées et départs d'employés, sans courriels ni fichiers Excel"
            : "Connectez-vous à votre espace de travail"}
        </p>
      </div>
      {demo && <DemoLogin />}
      {demo ? (
        <details className="w-full max-w-sm text-sm text-muted-foreground">
          <summary className="cursor-pointer">Se connecter avec un identifiant</summary>
          <div className="mt-4">
            <LoginForm />
          </div>
        </details>
      ) : (
        <LoginForm />
      )}
    </div>
  );
}
