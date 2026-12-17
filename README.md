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

Admin panel: `/admin` (seed'dagi `ADMIN_PHONE` / `ADMIN_PASSWORD` bilan kiring).

## Vercel + Neon/Supabase

1. Neon yoki Supabase'da baza oching, ulanish manzilini `DATABASE_URL` ga qo'ying.
2. Vercel'ga loyihani ulang va `.env.example` dagi o'zgaruvchilarni Environment Variables'ga kiriting.
3. Build buyrug'i: `prisma migrate deploy && next build`.
4. Birinchi marta `npm run seed` ni lokal kompyuterdan, ishlab chiqarish `DATABASE_URL` bilan ishga tushiring (`SEED_SAMPLE_PRODUCTS=false` bilan).

## To'lovlar

- **Payme**: kabinetda endpoint `https://<sayt>/api/payments/payme`. `PAYME_MERCHANT_ID` va `PAYME_KEY` bering.
- **Click**: Prepare va Complete URL `https://<sayt>/api/payments/click`. `CLICK_MERCHANT_ID`, `CLICK_SERVICE_ID`, `CLICK_SECRET_KEY` bering.
- Kalitlar bo'sh bo'lsa, usul checkout'da ko'rinmaydi va faqat naqd to'lov ishlaydi.

## Login

Parol (telefon yoki email), Google (`AUTH_GOOGLE_*` berilsa) va SMS-kod (Eskiz kalitlari berilsa; lokal rejimda kod server konsoliga chiqadi).

Rasmlar bazada saqlanadi (admin paneldan yuklanadi, brauzerda 1600 px gacha kichraytiriladi).
