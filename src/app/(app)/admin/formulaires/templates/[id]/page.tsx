import { TemplateEditor } from "~/components/admin/TemplateEditor";

export default async function TemplateEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="p-6">
      <TemplateEditor templateId={id} />
    </div>
  );
}
