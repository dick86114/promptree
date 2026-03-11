/*
  Warnings:

  - You are about to drop the column `alias` on the `AIConfig` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "AIConfig" DROP COLUMN "alias",
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "name" TEXT,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
