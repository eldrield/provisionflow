import { db } from "~/server/db";
import { QuestionnaireForm } from "~/components/questionnaire/QuestionnaireForm";

export default async function QuestionnairePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params; // Next.js 15: params is a Promise
  
  const tokenRow = await db.questionnaireToken.findUnique({
    where: { token },
    include: { request: true },
  });

  if (!tokenRow) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4">
        <div className="text-center">
          <h1 className="text-2xl font-semibold text-slate-200 mb-4">
            Lien invalide
          </h1>
          <p className="text-slate-400">
            Ce lien n'est pas valide ou n'existe pas. Veuillez contacter votre équipe RH.
          </p>
        </div>
      </main>
    );
  }

  if (tokenRow.expiresAt < new Date()) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4">
        <div className="text-center">
          <h1 className="text-2xl font-semibold text-slate-200 mb-4">
            Lien expiré
          </h1>
          <p className="text-slate-400">
            Ce lien a expiré. Veuillez contacter votre équipe RH.
          </p>
        </div>
      </main>
    );
  }

  if (tokenRow.usedAt !== null) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4">
        <div className="text-center">
          <h1 className="text-2xl font-semibold text-slate-200 mb-4">
            Questionnaire déjà complété
          </h1>
          <p className="text-slate-400">
            Questionnaire déjà complété. Merci pour votre réponse.
          </p>
        </div>
      </main>
    );
  }

  // Valid token - show the questionnaire form
  const { request } = tokenRow;
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <QuestionnaireForm 
        token={token} 
        request={{
          id: request.id,
          employeeName: request.employeeName,
          employeeDepartment: request.employeeDepartment,
          employeeSite: request.employeeSite,
          type: request.type,
          dueDate: request.dueDate?.toISOString() ?? null,
        }} 
      />
    </main>
  );
}
