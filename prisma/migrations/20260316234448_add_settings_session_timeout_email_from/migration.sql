-- AlterTable
ALTER TABLE "Settings" ADD COLUMN     "emailFrom" TEXT,
ADD COLUMN     "sessionTimeoutMinutes" INTEGER NOT NULL DEFAULT 30;
