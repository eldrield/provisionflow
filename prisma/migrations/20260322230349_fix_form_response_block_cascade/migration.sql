-- DropForeignKey
ALTER TABLE "FormResponse" DROP CONSTRAINT "FormResponse_blockId_fkey";

-- AddForeignKey
ALTER TABLE "FormResponse" ADD CONSTRAINT "FormResponse_blockId_fkey" FOREIGN KEY ("blockId") REFERENCES "FormBlock"("id") ON DELETE CASCADE ON UPDATE CASCADE;
