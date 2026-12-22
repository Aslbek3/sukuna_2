CREATE TABLE "Sale" (
    "productId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "soldAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Sale_pkey" PRIMARY KEY ("productId")
);

CREATE INDEX "Sale_soldAt_idx" ON "Sale"("soldAt");

-- Hozir "Sotilgan" turgan telefonlar. Aniq sotilgan vaqti saqlanmagan: oxirgi o'zgarish vaqti olinadi
INSERT INTO "Sale" ("productId", "name", "brand", "soldAt")
SELECT "id", "name", "brand", "updatedAt" FROM "Product" WHERE "stock" = 0;
