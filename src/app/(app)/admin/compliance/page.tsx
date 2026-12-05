"use client";

import { ComplianceSearchPanel } from "~/components/compliance/ComplianceSearchPanel";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";

export default function CompliancePage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Conformité des données</h1>
        <p className="text-slate-400 mt-1">
          Recherchez et gérez les données personnelles des employés conformément aux exigences RGPD/Loi 25
        </p>
      </div>

      <ComplianceSearchPanel />

      <Card className="bg-slate-800 border-slate-700">
        <CardHeader>
          <CardTitle className="text-white">Rétention des données</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <p className="text-slate-300">
              Conformément au principe de minimisation des données (FR47), seules les informations nécessaires à l'exécution des flux de travail sont conservées :
            </p>
            <ul className="list-disc list-inside space-y-2 text-slate-400">
              <li>Nom, département et site de l'employé</li>
              <li>Type de demande (intégration ou départ)</li>
              <li>Date d'échéance et priorité</li>
              <li>Assignations d'actifs et de logiciels</li>
              <li>Historique complet des tâches d'intégration/de départ</li>
            </ul>
            <p className="text-sm text-slate-500 mt-4">
              Les options d'anonymisation et de suppression ci-dessus permettent de respecter les droits des personnes concernées selon les réglementations applicables.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
