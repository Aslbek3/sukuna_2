# Telegram bot va Mini App

Tizim ikki qismdan iborat: **Mini App** (xaridorlar ko'radi, saytga hech kim kirmaydi) va **bot** (sotuvchilar telefon qo'shadi).

## Rollar

| Rol | Kim | Nima qila oladi |
| --- | --- | --- |
| **Superadmin** | `TELEGRAM_ADMIN_IDS` dagi odamlar | Do'kon yaratadi, sotuvchi havolasini beradi, do'konni yashiradi, umumiy kanal tugmasini yoqadi/o'chiradi, istalgan do'konga telefon qo'shadi |
| **Sotuvchi** | Do'kon havolasi orqali qo'shilgan odam | Faqat o'z do'koniga telefon qo'shadi, sotildi/o'chirish, do'kon Telegram username'i va kanal tugmasi |
| **Xaridor** | Boshqa hamma | Botda faqat «Do'konlarni ochish» tugmasi, Mini App'da ko'radi va sotuvchiga yozadi |

## Qanday ishlaydi

1. Superadmin botda **⚙️ Boshqaruv → ➕ Yangi do'kon** bosadi va do'kon nomini yozadi. Bot **bir martalik havola** beradi.
2. Havolani do'kon egasiga yuboradi. U bosib botni ochsa, shu do'kon sotuvchisi bo'ladi (Telegram username'i bo'lishi shart: xaridorlar shu orqali yozadi).
3. Sotuvchi **➕ Yangi telefon** orqali rasm, nom, narx va boshqalarni kiritadi. Telefon Mini App'ga qo'shiladi va (yoqilgan bo'lsa) umumiy kanalga e'lon tushadi.
4. Kanaldagi e'londa do'kon nomi, **«📲 Mini App'da ochish»** tugmasi (telefon sahifasini ochadi) va **«✉️ Sotuvchiga yozish»** tugmasi bor.
5. Mini App'da xaridor telefon sahifasidagi **«Sotuvchiga yozish»** ni bossa, sotuvchining Telegram chati tayyor matn bilan ochiladi.

## Kanalga e'lon: yoqish va o'chirish

Kanalga telefon tushishi uchun **ikkalasi ham yoqilgan** bo'lishi kerak:

- **Umumiy tugma** (superadmin): ⚙️ Boshqaruv → «Kanalga e'lonni hammasi uchun o'chirish/yoqish».
- **Do'kon tugmasi** (sotuvchi yoki superadmin): 🏪 Do'kon → «Kanalga e'lonni o'chirish/yoqish».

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
npx prisma migrate deploy   # do'konlar jadvali; eski telefonlar «Asosiy do'kon»ga o'tadi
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
| ➕ Yangi telefon, `/yangi` | sotuvchi, superadmin | Rasm → nom → brend → narx → xotira → rang → holat → tavsif → ko'rib chiqish → **E'lon qilish** (superadmin avval do'konni tanlaydi) |
| 📋 Ro'yxat, `/royxat` | sotuvchi (o'z do'koni), superadmin (hammasi) | Oxirgi 20 ta telefon: **Sotildi**, **Yana sotuvda**, **O'chirish** |
| 🏪 Do'kon | sotuvchi | Do'kon kartasi: Telegram username, kanalga e'lon tugmasi |
| ⚙️ Boshqaruv | superadmin | Umumiy kanal tugmasi, do'konlar ro'yxati, yangi do'kon, sotuvchi havolasi |
| 🛍 Mini App | hamma | Mini App'ni ochadi |
| Telefon nomini yozish | sotuvchi, superadmin | Shu nom bo'yicha qidiradi |
| `/bekor` | sotuvchi, superadmin | Joriy ishni bekor qiladi |

Rasmlar 1–10 ta, albom qilib yuborsa ham bo'ladi (oddiy rasm qilib, fayl emas). Narx: `12 500 000`, `12500000`, `12,5 mln` yoki `850 ming`. Albomli e'longa Telegram tugma qo'yishga ruxsat bermaydi, shuning uchun havolalar matnda bo'ladi.
