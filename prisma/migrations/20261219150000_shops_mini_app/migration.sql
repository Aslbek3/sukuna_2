-- Ko'p do'konli Mini App: Shop, Member, Product.shopId. Veb-sayt admin hisoblari olib tashlanadi.

-- DropTable
DROP TABLE "User";
DROP TABLE "LoginAttempt";
DROP TYPE "Role";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('SUPERADMIN', 'SELLER');

-- CreateTable
CREATE TABLE "Shop" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "telegramUsername" TEXT,
    "postToChannel" BOOLEAN NOT NULL DEFAULT true,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "inviteToken" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Shop_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Member" (
    "telegramId" BIGINT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'SELLER',
    "shopId" TEXT,
    "username" TEXT,
    "name" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Member_pkey" PRIMARY KEY ("telegramId")
);

-- Mavjud telefonlar bo'lsa, ularni bitta standart do'konga bog'laymiz
-- (eski adminTelegram sozlamasi shu do'konning Telegram'i bo'ladi).
INSERT INTO "Shop" ("id", "slug", "name", "telegramUsername", "updatedAt")
SELECT 'shop_default', 'asosiy-dokon', 'Asosiy do''kon',
       (SELECT "value" FROM "Setting" WHERE "key" = 'adminTelegram'), CURRENT_TIMESTAMP
WHERE EXISTS (SELECT 1 FROM "Product");

DELETE FROM "Setting" WHERE "key" = 'adminTelegram';

-- AlterTable
ALTER TABLE "Product" ADD COLUMN "shopId" TEXT;
UPDATE "Product" SET "shopId" = 'shop_default';
ALTER TABLE "Product" ALTER COLUMN "shopId" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Shop_slug_key" ON "Shop"("slug");
CREATE UNIQUE INDEX "Shop_inviteToken_key" ON "Shop"("inviteToken");
CREATE INDEX "Member_shopId_idx" ON "Member"("shopId");
CREATE INDEX "Product_shopId_active_idx" ON "Product"("shopId", "active");

-- AddForeignKey
ALTER TABLE "Member" ADD CONSTRAINT "Member_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Product" ADD CONSTRAINT "Product_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
