-- AlterTable
ALTER TABLE "UserAccount" ADD COLUMN     "department" TEXT;

-- CreateIndex
CREATE INDEX "Request_employeeDepartment_idx" ON "Request"("employeeDepartment");
