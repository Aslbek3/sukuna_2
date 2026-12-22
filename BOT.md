# Telegram bot va Mini App

Tizim ikki qismdan iborat: **Mini App** (xaridorlar ko'radi, saytga hech kim kirmaydi) va **bot** (sotuvchilar telefon qo'shadi).

## Rollar

| Rol | Kim | Nima qila oladi |
| --- | --- | --- |
| **Superadmin** | `TELEGRAM_ADMIN_IDS` dagi odamlar | Sotuvchi havolasini beradi, sotuvchini o'chiradi/qayta yoqadi, umumiy kanal tugmasini boshqaradi, istalgan sotuvchi nomidan telefon qo'shadi |
| **Sotuvchi** | Havola orqali qo'shilgan odam | Faqat o'z telefonlarini qo'shadi, narx va tavsifni o'zgartirish, sotildi/o'chirish, profil (nom, Telegram username, kanal tugmasi) |
| **Xaridor** | Boshqa hamma | Botda faqat Mini App tugmasi, Mini App'da ko'radi va sotuvchiga yozadi |

Do'konlar yo'q: har telefon bevosita sotuvchiga bog'lanadi, xaridor shu sotuvchining Telegram username'iga yozadi.

## Qanday ishlaydi

1. Superadmin botda **⚙️ Boshqaruv → 🔗 Yangi sotuvchi havolasi** bosadi. Bot **bir martalik havola** beradi.
2. Havolani sotuvchiga yuboradi. U bosib botni ochsa, sotuvchi bo'ladi (Telegram username'i bo'lishi shart: xaridorlar shu orqali yozadi).
3. Sotuvchi **➕ Yangi telefon** orqali rasm, nom, narx va boshqalarni kiritadi. Telefon Mini App'ga qo'shiladi va (yoqilgan bo'lsa) umumiy kanalga e'lon tushadi.
4. Kanaldagi e'londa sotuvchi nomi, **«📲 Mini App'da ochish»** va **«✉️ Sotuvchiga yozish»** tugmalari bor.
5. Mini App'da xaridor telefon sahifasidagi **«Sotuvchiga yozish»** ni bossa, sotuvchining Telegram chati tayyor matn bilan ochiladi.
6. Superadmin sotuvchini **⚙️ Boshqaruv** ro'yxatidan ochib, o'chirishi mumkin: sotuvchi botga kira olmaydi va telefonlari Mini App'da yashiriladi (qayta yoqsa, qaytadi).

Eski do'konlardan ko'chirilgan sotuvchilar (hali botga kirmagan) ro'yxatda ko'rinadi: superadmin ularning nomi va username'ini tahrirlay oladi va ular nomidan telefon qo'sha oladi.

Superadmin huquqi faqat `TELEGRAM_ADMIN_IDS` dan olinadi: ID ro'yxatdan olib tashlanib, bot va Mini App qayta ishga tushirilsa, huquq ham yo'qoladi.

Sotuvchi Telegram username'ini almashtirsa, bot buni o'zi payqab (har soatda va sotuvchi botga yozganda) Mini App va kanal e'lonlarini yangilaydi. Profilda qo'lda boshqa username yozilgan bo'lsa, unga tegmaydi.

## Kanalga e'lon: yoqish va o'chirish

Kanalga telefon tushishi uchun **ikkalasi ham yoqilgan** bo'lishi kerak:

- **Umumiy tugma** (superadmin): ⚙️ Boshqaruv → «Kanalga e'lonni hammasi uchun o'chirish/yoqish».
- **Sotuvchi tugmasi** (sotuvchi yoki superadmin): 👤 Profil → «Kanalga e'lonni o'chirish/yoqish».

O'chiq bo'lsa, telefon baribir Mini App'ga qo'shiladi, faqat kanalga e'lon qilinmaydi. Avval tushgan e'lonlar «Sotildi» va «O'chirish» da baribir yangilanadi.

## 1. Bot, kanal va Mini App'ni tayyorlash

1. [@BotFather](https://t.me/BotFather) ga `/newbot` yozing, **token**ni oling.
2. **Mini App**: BotFather → `/mybots` → botingiz → **Bot Settings → Configure Mini App** (yoki **Menu Button**) → Mini App manzili sifatida `MINIAPP_URL` ni (https, subdomen) kiriting. Shundan keyin `t.me/bot_username?startapp=...` havolalari Mini App'ni ochadi. Qisqa nom berib (`/newapp`) `t.me/bot/NOM` ko'rinishini ishlatsangiz, `.env` ga `MINIAPP_SHORT_NAME` ni yozing.
3. Botni umumiy kanalingizga **admin** qiling. Ruxsatlar: *Xabar joylash*, *Xabarlarni tahrirlash*, *Xabarlarni o'chirish*.
4. O'z Telegram ID raqamingiz: [@userinfobot](https://t.me/userinfobot). Uni `TELEGRAM_ADMIN_IDS` ga yozing.

## 2. Serverda `.env`

`.env.example` dagi hamma qiymatlarni to'ldiring (`MINIAPP_URL`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHANNEL_ID`, `TELEGRAM_ADMIN_IDS`, `REVALIDATE_SECRET`, `NEXT_PUBLIC_BOT_USERNAME`).

`REVALIDATE_SECRET` Mini App va bot uchun bitta bo'lishi kerak: bot o'zgartirish qilganda Mini App keshini darhol yangilaydi.

## 3. Yangilash va ishga tushirish (VPS)

```bash
cd /sayt/papkasi
git pull
npm install
# Avval bazadan zaxira nusxa oling (pg_dump)!
npx prisma migrate deploy   # do'konlar olib tashlanadi; telefonlar sotuvchiga o'tadi
npm run build
pm2 restart phone-bazaar    # Mini App (nomi sizda boshqacha bo'lishi mumkin)

# Botni alohida jarayon sifatida:
pm2 start npm --name phone-bot -- run bot
pm2 save
pm2 logs phone-bot          # "Bot ishga tushdi: @..." chiqishi kerak
```

Mini App uchun domen/subdomen va **https** (Nginx + Let's Encrypt) kerak, Telegram http'ni qabul qilmaydi. Bot esa **long polling** bilan ishlaydi: webhook yoki ochiq port kerak emas. Bir token bilan faqat **bitta** bot jarayoni ishlashi kerak (aks holda Telegram 409 xato beradi).

## 4. Botdan foydalanish

| Tugma / buyruq | Kimga | Nima qiladi |
| --- | --- | --- |
| ➕ Yangi telefon, `/yangi` | sotuvchi, superadmin | Rasm → nom → brend → narx → xotira → rang → holat → tavsif → ko'rib chiqish → **E'lon qilish** (superadmin avval sotuvchini tanlaydi) |
| 📋 Ro'yxat, `/royxat` | sotuvchi (o'zining), superadmin (hammasi) | Oxirgi 20 ta telefon: **Narxini o'zgartirish**, **Tavsifini o'zgartirish**, **Sotildi**, **Yana sotuvda**, **O'chirish** (kanal e'loni ham yangilanadi) |
| 👤 Profil | sotuvchi, superadmin | Nom, Telegram username, kanalga e'lon tugmasi |
| ⚙️ Boshqaruv | superadmin | Umumiy kanal tugmasi, sotuvchilar ro'yxati, yangi sotuvchi havolasi |
| 🛍 Mini App | hamma | Mini App'ni ochadi |
| Telefon nomini yozish | sotuvchi, superadmin | Shu nom bo'yicha qidiradi |
| `/bekor` | sotuvchi, superadmin | Joriy ishni bekor qiladi |

Rasmlar 1–10 ta, albom qilib yuborsa ham bo'ladi (oddiy rasm qilib, fayl emas). Narx: `12 500 000`, `12500000`, `12,5 mln` yoki `850 ming`. Albomli e'longa Telegram tugma qo'yishga ruxsat bermaydi, shuning uchun havolalar matnda bo'ladi.
