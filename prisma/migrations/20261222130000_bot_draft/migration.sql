-- Botda boshlangan, hali joylanmagan e'lonlar: bot qayta ishga tushganda yo'qolmaydi
CREATE TABLE "BotDraft" (
    "telegramId" BIGINT NOT NULL,
    "data" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BotDraft_pkey" PRIMARY KEY ("telegramId")
);
