-- AlterTable
ALTER TABLE "Request" ADD COLUMN     "expectedDeliveryDate" TIMESTAMP(3),
ADD COLUMN     "notes" TEXT;

-- CreateTable
CREATE TABLE "QuestionnaireToken" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "managerId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuestionnaireToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "QuestionnaireToken_token_key" ON "QuestionnaireToken"("token");

-- CreateIndex
CREATE INDEX "QuestionnaireToken_token_idx" ON "QuestionnaireToken"("token");

-- CreateIndex
CREATE INDEX "QuestionnaireToken_requestId_idx" ON "QuestionnaireToken"("requestId");

-- AddForeignKey
ALTER TABLE "QuestionnaireToken" ADD CONSTRAINT "QuestionnaireToken_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "Request"("id") ON DELETE CASCADE ON UPDATE CASCADE;
