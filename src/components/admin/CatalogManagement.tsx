"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";
import { useSession } from "next-auth/react";
import { SoftwareCatalogTab } from "./SoftwareCatalogTab";
import { EquipmentTypeTab } from "./EquipmentTypeTab";
import { TaskTemplateEditor } from "./TaskTemplateEditor";
import { DepartmentTab } from "./DepartmentTab";

export function CatalogManagement() {
  const [activeTab, setActiveTab] = useState("software");
  const { data: session } = useSession();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Gestion des catalogues</h1>
        <p className="text-muted-foreground">
          Gérez les logiciels, équipements, modèles de tâches et départements.
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="software">Logiciels</TabsTrigger>
          <TabsTrigger value="equipment">Équipements</TabsTrigger>
          <TabsTrigger value="tasks">Tâches par département</TabsTrigger>
          {session?.user?.role === "ADMIN" && (
            <TabsTrigger value="departments">Départements</TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="software" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Catalogue des logiciels</CardTitle>
              <CardDescription>
                Gérez la liste des logiciels disponibles pour l'attribution de licences.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SoftwareCatalogTab />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="equipment" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Types d'équipements</CardTitle>
              <CardDescription>
                Gérez les types d'équipements disponibles pour l'inventaire.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <EquipmentTypeTab />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tasks" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Modèles de tâches par département</CardTitle>
              <CardDescription>
                Configurez les modèles de tâches pour chaque département et type de demande.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <TaskTemplateEditor />
            </CardContent>
          </Card>
        </TabsContent>

        {session?.user?.role === "ADMIN" && (
          <TabsContent value="departments" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Gestion des départements</CardTitle>
                <CardDescription>
                  Gérez les départements et leurs gestionnaires assignés.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <DepartmentTab />
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
