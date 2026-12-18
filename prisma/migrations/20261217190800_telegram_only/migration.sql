-- Savat, buyurtma va onlayn to'lov olib tashlandi (sayt faqat Telegram orqali sotadi).
-- Qayta ishga tushirishga chidamli: jadval yoki tur bo'lmasa ham xato bermaydi.
DROP TABLE IF EXISTS "PaymentTransaction" CASCADE;
DROP TABLE IF EXISTS "OrderItem" CASCADE;
DROP TABLE IF EXISTS "Order" CASCADE;
DROP TYPE IF EXISTS "OrderStatus";
DROP TYPE IF EXISTS "PaymentMethod";
DROP TYPE IF EXISTS "PaymentStatus";

-- Admin paneldan o'zgartiriladigan sozlamalar (Telegram username)
CREATE TABLE IF NOT EXISTS "Setting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
);
