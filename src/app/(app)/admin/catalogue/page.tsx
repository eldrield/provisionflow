import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { CatalogueTab } from "~/components/admin/CatalogueTab";
import { TemplatesTab } from "~/components/admin/TemplatesTab";

export default function CataloguePage() {
  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-slate-100">
          Catalogue & Templates
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Gérez les éléments du catalogue et les templates de formulaires.
        </p>
      </div>
      <Tabs defaultValue="catalogue">
        <TabsList className="mb-4">
          <TabsTrigger value="catalogue">Catalogue</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
        </TabsList>
        <TabsContent value="catalogue">
          <CatalogueTab />
        </TabsContent>
        <TabsContent value="templates">
          <TemplatesTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
