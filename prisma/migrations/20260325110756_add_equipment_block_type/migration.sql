-- AlterEnum
ALTER TYPE "FormBlockType" ADD VALUE 'EQUIPMENT';

-- CreateTable
CREATE TABLE "FormBlockEquipment" (
    "id" TEXT NOT NULL,
    "blockId" TEXT NOT NULL,
    "requiresSerialNumber" BOOLEAN NOT NULL DEFAULT true,
    "requiresPurchasePrice" BOOLEAN NOT NULL DEFAULT false,
    "defaultType" TEXT,

    CONSTRAINT "FormBlockEquipment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FormBlockEquipment_blockId_key" ON "FormBlockEquipment"("blockId");

-- AddForeignKey
ALTER TABLE "FormBlockEquipment" ADD CONSTRAINT "FormBlockEquipment_blockId_fkey" FOREIGN KEY ("blockId") REFERENCES "FormBlock"("id") ON DELETE CASCADE ON UPDATE CASCADE;
