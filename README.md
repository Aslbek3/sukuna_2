# Phone Bazaar: telefonlar Mini App'i

Telefonlar bozori, **faqat Telegram Mini App** ko'rinishida (telefon uchun, ommaviy veb-sayt yo'q).
Next.js 16 + TypeScript, Tailwind CSS, PostgreSQL + Prisma, grammY (Telegram bot).

- **Xaridor**: botdagi tugma yoki kanal e'lonidagi «Mini App'da ochish» orqali telefonlarni ko'radi, qidiradi, filtrlaydi va **«Sotuvchiga yozish»** bilan yagona aloqa username'ining Telegram chatini ochadi.
- **Sotuvchi (superadmin)**: botga telefon qo'shadi. Aloqa username'ini o'zgartirish, kanalga e'lonni yoqish/o'chirish: [BOT.md](BOT.md).
- Til: faqat o'zbekcha.

## Eng oson: bitta buyruq (PostgreSQL o'rnatmasdan)

```bash
npm install
npm run local                 # o'z bazasini ishga tushiradi, namuna telefonlar va telefonlarni qo'yadi, http://localhost:3000
LOCAL_DEV=1 npm run local     # xuddi shu, lekin tez ishlab chiqish rejimida (next dev)
```

Lokal rejimda Mini App oddiy brauzerda ham ochiladi (`NEXT_PUBLIC_ALLOW_BROWSER`). Telefon o'lchamida (375 px) ko'ring. Telegram ichida sinash uchun https manzil (masalan tunnel) kerak.

## O'z PostgreSQL bilan

```bash
cp .env.example .env        # qiymatlarni to'ldiring (kamida DATABASE_URL)
npm install
npx prisma migrate deploy   # bazani yaratadi
npm run seed                # namuna telefonlar va telefonlar (ixtiyoriy)
npm run dev
```

## Telegram bot

`npm run bot`. Sozlash va rollar: [BOT.md](BOT.md). Serverga qo'yish: [DEPLOY.md](DEPLOY.md).

## Eslatmalar

- Mini App Telegram tashqarisida ochilsa, «Telegram'da ochish» ekrani chiqadi (lokal/dev rejimidan tashqari). Ma'lumotlar ochiq, shuning uchun bu faqat qulaylik uchun to'siq.
- Rasmlar bazada saqlanadi (bot yuklaydi, `/api/images/[id]` orqali beriladi). Ekranda `next/image` tayyorlagan kichik nusxa ko'rinadi, nusxalar `.next/cache/images` da keshlanadi.
- Admin panel yo'q: hammasi bot orqali boshqariladi. Mini App ichidagi boshqaruv keyingi bosqichda.
Mini App'da superadmin uchun `/admin` bo'limi bor (telefonlar, aloqa username'i, kanal, statistika): Admin tabi faqat TELEGRAM_ADMIN_IDS dagilarga ko'rinadi.
