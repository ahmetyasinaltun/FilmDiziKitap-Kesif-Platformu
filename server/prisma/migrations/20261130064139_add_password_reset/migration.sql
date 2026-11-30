-- AlterEnum
ALTER TYPE "AuthTokenPurpose" ADD VALUE 'RESET_PASSWORD';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "sessionVersion" INTEGER NOT NULL DEFAULT 0;
