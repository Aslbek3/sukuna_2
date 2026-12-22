-- Do'konlar olib tashlandi: telefon sotuvchiga (Member) bog'lanadi.
-- DIQQAT: migratsiyadan oldin bazadan zaxira nusxa oling (pg_dump).

-- Sotuvchi ustunlari
ALTER TABLE "Member" ADD COLUMN "postToChannel" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Member" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;

-- Bir martalik sotuvchi havolalari
CREATE TABLE "Invite" (
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Invite_pkey" PRIMARY KEY ("token")
);
INSERT INTO "Invite" ("token") SELECT "inviteToken" FROM "Shop" WHERE "inviteToken" IS NOT NULL;

-- Do'konning Telegram username'i va holati sotuvchiga ko'chadi
UPDATE "Member" m
SET "username" = COALESCE(s."telegramUsername", m."username"),
    "name" = COALESCE(m."name", s."name"),
    "postToChannel" = s."postToChannel",
    "active" = s."active"
FROM "Shop" s
WHERE m."shopId" = s."id";

-- Sotuvchisi yo'q do'konlar uchun o'rinbosar sotuvchi (manfiy id)
INSERT INTO "Member" ("telegramId", "role", "username", "name", "postToChannel", "active")
SELECT -(row_number() OVER (ORDER BY s."createdAt"))::bigint, 'SELLER', s."telegramUsername", s."name", s."postToChannel", s."active"
FROM "Shop" s
WHERE NOT EXISTS (SELECT 1 FROM "Member" m WHERE m."shopId" = s."id")
  AND EXISTS (SELECT 1 FROM "Product" p WHERE p."shopId" = s."id");

-- Telefonlarni sotuvchiga bog'lash
ALTER TABLE "Product" ADD COLUMN "sellerId" BIGINT;
UPDATE "Product" p
SET "sellerId" = (
  SELECT m."telegramId" FROM "Member" m
  WHERE m."shopId" = p."shopId"
     OR (m."telegramId" < 0 AND m."name" = (SELECT s."name" FROM "Shop" s WHERE s."id" = p."shopId"))
  ORDER BY m."createdAt" LIMIT 1
);
ALTER TABLE "Product" ALTER COLUMN "sellerId" SET NOT NULL;

-- Eski do'kon bog'lanishlarini olib tashlash
ALTER TABLE "Product" DROP CONSTRAINT "Product_shopId_fkey";
DROP INDEX "Product_shopId_active_idx";
ALTER TABLE "Product" DROP COLUMN "shopId";
ALTER TABLE "Member" DROP CONSTRAINT "Member_shopId_fkey";
DROP INDEX "Member_shopId_idx";
ALTER TABLE "Member" DROP COLUMN "shopId";
DROP TABLE "Shop";

CREATE INDEX "Product_sellerId_active_idx" ON "Product"("sellerId", "active");
ALTER TABLE "Product" ADD CONSTRAINT "Product_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "Member"("telegramId") ON DELETE RESTRICT ON UPDATE CASCADE;
