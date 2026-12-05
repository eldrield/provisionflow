-- CreateEnum
CREATE TYPE "FormBlockType" AS ENUM ('QUESTION', 'TASK_SECTION', 'INFO_FIELD', 'SUB_TEMPLATE');

-- CreateEnum
CREATE TYPE "FormAnswerType" AS ENUM ('RADIO', 'TEXT', 'AUTOCOMPLETE_EMPLOYEE', 'DROPDOWN', 'MULTISELECT', 'DATE');

-- CreateTable
CREATE TABLE "FormTemplate" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "tenantId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FormTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FormBlock" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "type" "FormBlockType" NOT NULL,
    "label" TEXT NOT NULL,
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "conditionBlockId" TEXT,
    "conditionValue" TEXT,
    "subTemplateId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FormBlock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FormBlockQuestion" (
    "id" TEXT NOT NULL,
    "blockId" TEXT NOT NULL,
    "answerType" "FormAnswerType" NOT NULL,
    "options" JSONB,
    "placeholder" TEXT,

    CONSTRAINT "FormBlockQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FormBlockTaskSection" (
    "id" TEXT NOT NULL,
    "blockId" TEXT NOT NULL,

    CONSTRAINT "FormBlockTaskSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FormResponse" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "blockId" TEXT NOT NULL,
    "respondedById" TEXT NOT NULL,
    "respondedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "value" JSONB NOT NULL,

    CONSTRAINT "FormResponse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RequestActivityLog" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "userRole" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "blockId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RequestActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_CatalogItemToFormBlockTaskSection" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_CatalogItemToFormBlockTaskSection_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "FormTemplate_tenantId_idx" ON "FormTemplate"("tenantId");

-- CreateIndex
CREATE INDEX "FormTemplate_tenantId_isActive_idx" ON "FormTemplate"("tenantId", "isActive");

-- CreateIndex
CREATE INDEX "FormBlock_templateId_order_idx" ON "FormBlock"("templateId", "order");

-- CreateIndex
CREATE INDEX "FormBlock_templateId_idx" ON "FormBlock"("templateId");

-- CreateIndex
CREATE UNIQUE INDEX "FormBlockQuestion_blockId_key" ON "FormBlockQuestion"("blockId");

-- CreateIndex
CREATE UNIQUE INDEX "FormBlockTaskSection_blockId_key" ON "FormBlockTaskSection"("blockId");

-- CreateIndex
CREATE INDEX "FormResponse_requestId_idx" ON "FormResponse"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "FormResponse_requestId_blockId_key" ON "FormResponse"("requestId", "blockId");

-- CreateIndex
CREATE INDEX "RequestActivityLog_requestId_createdAt_idx" ON "RequestActivityLog"("requestId", "createdAt");

-- CreateIndex
CREATE INDEX "RequestActivityLog_requestId_idx" ON "RequestActivityLog"("requestId");

-- CreateIndex
CREATE INDEX "_CatalogItemToFormBlockTaskSection_B_index" ON "_CatalogItemToFormBlockTaskSection"("B");

-- AddForeignKey
ALTER TABLE "FormTemplate" ADD CONSTRAINT "FormTemplate_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "UserAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormBlock" ADD CONSTRAINT "FormBlock_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "FormTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormBlock" ADD CONSTRAINT "FormBlock_subTemplateId_fkey" FOREIGN KEY ("subTemplateId") REFERENCES "FormTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormBlock" ADD CONSTRAINT "FormBlock_conditionBlockId_fkey" FOREIGN KEY ("conditionBlockId") REFERENCES "FormBlock"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormBlockQuestion" ADD CONSTRAINT "FormBlockQuestion_blockId_fkey" FOREIGN KEY ("blockId") REFERENCES "FormBlock"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormBlockTaskSection" ADD CONSTRAINT "FormBlockTaskSection_blockId_fkey" FOREIGN KEY ("blockId") REFERENCES "FormBlock"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormResponse" ADD CONSTRAINT "FormResponse_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "Request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormResponse" ADD CONSTRAINT "FormResponse_blockId_fkey" FOREIGN KEY ("blockId") REFERENCES "FormBlock"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormResponse" ADD CONSTRAINT "FormResponse_respondedById_fkey" FOREIGN KEY ("respondedById") REFERENCES "UserAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequestActivityLog" ADD CONSTRAINT "RequestActivityLog_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "Request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequestActivityLog" ADD CONSTRAINT "RequestActivityLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequestActivityLog" ADD CONSTRAINT "RequestActivityLog_blockId_fkey" FOREIGN KEY ("blockId") REFERENCES "FormBlock"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CatalogItemToFormBlockTaskSection" ADD CONSTRAINT "_CatalogItemToFormBlockTaskSection_A_fkey" FOREIGN KEY ("A") REFERENCES "CatalogItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CatalogItemToFormBlockTaskSection" ADD CONSTRAINT "_CatalogItemToFormBlockTaskSection_B_fkey" FOREIGN KEY ("B") REFERENCES "FormBlockTaskSection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
