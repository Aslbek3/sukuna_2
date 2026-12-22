# Telegram bot va Mini App

Tizim ikki qismdan iborat: **Mini App** (xaridorlar ko'radi, saytga hech kim kirmaydi) va **bot** (superadmin telefon qo'shadi va boshqaradi).

## Rollar

| Rol | Kim | Nima qila oladi |
| --- | --- | --- |
| **Superadmin** | `TELEGRAM_ADMIN_IDS` dagi odam | Telefon qo'shadi, narx/tavsifni o'zgartiradi, sotildi/o'chirish, kanal tugmasi, aloqa username'i |
| **Xaridor** | Boshqa hamma | Botda faqat Mini App tugmasi, Mini App'da ko'radi va «Sotuvchiga yozish» bosadi |

Sotuvchilar va do'konlar yo'q: hamma telefonni bitta superadmin sotadi. Xaridor «Sotuvchiga yozish» ni bossa, **aloqa username'i**ga yoziladi.

## Qanday ishlaydi

1. Superadmin **➕ Yangi telefon** orqali rasm, nom, narx va boshqalarni kiritadi. Telefon Mini App'ga qo'shiladi va (yoqilgan bo'lsa) umumiy kanalga e'lon tushadi.
2. Kanaldagi e'londa **«📲 Mini App'da ochish»** va **«✉️ Sotuvchiga yozish»** tugmalari bor.
3. Mini App'da xaridor telefon sahifasidagi **«Sotuvchiga yozish»** ni bossa, aloqa username'ining Telegram chati ochiladi.

**Aloqa username'i**: ⚙️ Boshqaruv → «Aloqa username'ini o'zgartirish». O'zgarsa, Mini App va kanaldagi e'lonlar yangilanadi (kanalda sekin, fonda). Kiritilmagan bo'lsa, telefon egasining eski username'i ishlatiladi (eski ma'lumotlar buzilmaydi).

Superadmin huquqi faqat `TELEGRAM_ADMIN_IDS` dan olinadi: ID ro'yxatdan olib tashlanib, bot va Mini App qayta ishga tushirilsa, huquq ham yo'qoladi.

## Bo'lib to'lash hisoblagichi

Mini App → Admin → Sozlamalar → «Bo'lib to'lash shartlari»: har muddat (oy) uchun ustama foizini kiriting. Bu shartlar bo'lib to'lash yoqilgan hamma telefonga bir xil.

Bo'lib to'lash har telefon uchun ixtiyoriy va boshida o'chiq. Yoqish: yangi telefon qo'shganda bot so'raydi (shartlar kiritilgan bo'lsa), keyin esa botdagi 📋 Ro'yxat yoki Admin → Telefonlar orqali. Hisoblagich faqat hisoblaydi, to'lov qabul qilmaydi.

## Bir vaqtda ishlash va qayta ishga tushish

- Turli odamlarning xabarlari parallel bajariladi: bir admin rasm yuklayotganda boshqalar kutmaydi. Bitta odamning xabarlari esa yuborilgan tartibda bajariladi.
- Boshlangan, hali joylanmagan e'lon bazada (`BotDraft`) saqlanadi. Bot qayta ishga tushsa, suhbat to'xtagan joyidan davom etadi. Joylash paytida uzilgan bo'lsa, bot «Joylash» tugmasini qayta yuboradi. 7 kundan eski chala e'lon o'chiriladi.

## Kanalga e'lon: yoqish va o'chirish

Kanalga e'lon: ⚙️ Boshqaruv → «Kanalga e'lonni yoqish/o'chirish». O'chiq bo'lsa, telefon baribir Mini App'ga qo'shiladi, faqat kanalga e'lon qilinmaydi. Avval tushgan e'lonlar «Sotildi» va «O'chirish» da baribir yangilanadi.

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
npx prisma migrate deploy   # yangi migratsiya bo'lsa (avval zaxira nusxa oling)
npm run build
pm2 restart phone-bazaar    # Mini App (nomi sizda boshqacha bo'lishi mumkin)

# Botni alohida jarayon sifatida:
pm2 start npm --name phone-bot -- run bot
pm2 save
pm2 logs phone-bot          # "Bot ishga tushdi: @..." chiqishi kerak
```

Mini App uchun domen/subdomen va **https** (Nginx + Let's Encrypt) kerak, Telegram http'ni qabul qilmaydi. Bot esa **long polling** bilan ishlaydi: webhook yoki ochiq port kerak emas. Bir token bilan faqat **bitta** bot jarayoni ishlashi kerak (aks holda Telegram 409 xato beradi).

## 4. Botdan foydalanish

Tugmalar xabar yozish maydoni ostidagi panelda turadi. E'lon to'ldirilayotganda panelda faqat «❌ Bekor qilish» qoladi, tugagach asosiy panel qaytadi. Panel ko'rinmasa, `/start` yuboring.

| Tugma / buyruq | Kimga | Nima qiladi |
| --- | --- | --- |
| ➕ Yangi telefon, `/yangi` | superadmin | Rasm → nom → brend → narx → xotira → rang → holat → tavsif → bo'lib to'lash → ko'rib chiqish → **E'lon qilish** |
| 📋 Ro'yxat, `/royxat` | superadmin | Oxirgi 20 ta telefon: **Narxini o'zgartirish**, **Tavsifini o'zgartirish**, **Bo'lib to'lashni yoqish/o'chirish**, **Sotildi**, **Yana sotuvda**, **O'chirish** (kanal e'loni ham yangilanadi) |
| ⚙️ Boshqaruv | superadmin | Kanalga e'lon tugmasi, aloqa username'i |
| 🛍 Mini App | superadmin | Mini App'ni (Admin bo'limi bilan) ochadigan tugma yuboradi |
| 🛍 Telefonlarni ko'rish | xaridor | Mini App'ni ochadi |
| ℹ️ Yordam, `/help` | superadmin | Qisqa yo'riqnoma |
| Telefon nomini yozish | superadmin | Shu nom bo'yicha qidiradi |
| ❌ Bekor qilish, `/bekor` | superadmin | Joriy ishni bekor qiladi |

Rasmlar 1–10 ta, albom qilib yuborsa ham bo'ladi (oddiy rasm qilib, fayl emas). Narx: `12 500 000`, `12500000`, `12,5 mln` yoki `850 ming`. Albomli e'longa Telegram tugma qo'yishga ruxsat bermaydi, shuning uchun havolalar matnda bo'ladi.
