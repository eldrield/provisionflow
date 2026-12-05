-- AlterTable
ALTER TABLE "FormTemplateOrder" ADD CONSTRAINT "FormTemplateOrder_pkey" PRIMARY KEY ("formId", "templateId");

-- DropIndex
DROP INDEX "FormTemplateOrder_formId_templateId_key";
