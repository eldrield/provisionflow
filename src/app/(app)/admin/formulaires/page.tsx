import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { FormulaireTab } from "~/components/admin/FormulaireTab";
import { CatalogueTab } from "~/components/admin/CatalogueTab";
import { TemplatesTab } from "~/components/admin/TemplatesTab";

export default function FormulaireAdminPage() {
  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-slate-100">
          Formulaires
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Gérez les formulaires, templates et éléments du catalogue.
        </p>
      </div>
      <Tabs defaultValue="formulaires">
        <TabsList className="mb-4">
          <TabsTrigger value="formulaires">Formulaires</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="catalogue">Catalogue</TabsTrigger>
        </TabsList>
        <TabsContent value="formulaires">
          <FormulaireTab />
        </TabsContent>
        <TabsContent value="templates">
          <TemplatesTab />
        </TabsContent>
        <TabsContent value="catalogue">
          <CatalogueTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
