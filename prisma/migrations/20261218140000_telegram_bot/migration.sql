-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "telegramMessageIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[];
