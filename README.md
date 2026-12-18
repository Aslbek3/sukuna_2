# Phone Bazaar

Telefon do'koni sayti. Next.js 16 + TypeScript, Tailwind CSS, PostgreSQL + Prisma, Auth.js, Click/Payme.

## Eng oson: bitta buyruq (PostgreSQL o'rnatmasdan)

```bash
npm install
npm run local     # o'z bazasini ishga tushiradi, namuna telefonlarni qo'yadi, saytni http://localhost:3000 da ochadi
```

## Lokal ishga tushirish (o'z PostgreSQL bilan)

```bash
cp .env.example .env        # qiymatlarni to'ldiring (kamida DATABASE_URL va AUTH_SECRET)
npm install
npx prisma migrate deploy   # bazani yaratadi
npm run seed                # admin va namuna telefonlar
npm run dev
```

Admin panel: `/admin/login` (`.env` dagi `ADMIN_PHONE` / `ADMIN_PASSWORD` bilan kiring).

Admin paroli kodda ham, repoda ham yo'q. Serverda `.env` ga `ADMIN_PASSWORD` ni o'zingiz yozing, so'ng `npm run seed` admin yaratadi. `npm run local` esa parol berilmasa tasodifiy parol yaratib, `.env` ga yozadi.

## Vercel + Neon/Supabase

1. Neon yoki Supabase'da baza oching, ulanish manzilini `DATABASE_URL` ga qo'ying.
2. Vercel'ga loyihani ulang va `.env.example` dagi o'zgaruvchilarni Environment Variables'ga kiriting.
3. Build buyrug'i: `prisma migrate deploy && next build`.
4. Birinchi marta `npm run seed` ni lokal kompyuterdan, ishlab chiqarish `DATABASE_URL` bilan ishga tushiring (`SEED_SAMPLE_PRODUCTS=false` bilan).

## To'lovlar

- **Payme**: kabinetda endpoint `https://<sayt>/api/payments/payme`. `PAYME_MERCHANT_ID` va `PAYME_KEY` bering.
- **Click**: Prepare va Complete URL `https://<sayt>/api/payments/click`. `CLICK_MERCHANT_ID`, `CLICK_SERVICE_ID`, `CLICK_SECRET_KEY` bering.
- Kalitlar bo'sh bo'lsa, usul checkout'da ko'rinmaydi va faqat naqd to'lov ishlaydi.

## Telegram e'lon boti

Botga yuborilgan telefon saytga qo'shiladi va kanalga e'lon qilinadi: `npm run bot`. Sozlash va VPS'da ishga tushirish: [BOT.md](BOT.md).

## Kirish va admin panel

Admin Telegram username'i admin panelda (Sozlamalar) kiritiladi. Saytda oddiy foydalanuvchi hisobi yo'q: xaridorlar ro'yxatdan o'tmasdan buyurtma beradi va "Admin bilan bog'lanish" tugmasi orqali Telegram lichkaga yozadi.
Admin paneli saytda hech qayerda ko'rinmaydi. Faqat `/admin/login` manzilidan parol bilan kiriladi (5 marta xato bo'lsa 15 daqiqa bloklanadi). Kirmagan odamga `/admin` 404 ko'rsatadi.

Rasmlar bazada saqlanadi (admin paneldan yuklanadi, brauzerda 1600 px gacha kichraytiriladi).
