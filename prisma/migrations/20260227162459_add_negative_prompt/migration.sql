-- AlterTable
ALTER TABLE "Version" ADD COLUMN "negativePrompt" TEXT;

-- CreateTable
CREATE TABLE "SystemSetting" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL
);
