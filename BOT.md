# Telegram e'lon boti

Admin botga telefon rasmlari va ma'lumotlarini yuboradi. Bot tasdiqlangandan so'ng:

1. telefonni **saytga** qo'shadi (rasmlar sayt bazasiga saqlanadi);
2. **kanalga** e'lon tashlaydi: rasm(lar), nom, xotira, rang, holat, narx, tavsif, "Saytda ko'rish" havolasi va admin username'i.

Ro'yxatdan telefonni **«Sotildi»** deb belgilash mumkin: saytda «Hozircha tugagan» bo'ladi, kanaldagi e'lon boshiga «❌ SOTILDI» yoziladi. **«O'chirish»** telefonni saytdan va kanaldan o'chiradi.

Botdan faqat `TELEGRAM_ADMIN_IDS` dagi odamlar foydalana oladi. Boshqalarga bot faqat ularning ID raqamini aytadi.

## 1. Bot va kanalni tayyorlash

1. Telegram'da [@BotFather](https://t.me/BotFather) ga `/newbot` yozing, nom bering va **token**ni oling.
2. Botni kanalingizga **admin** qilib qo'shing. Ruxsatlar: *Xabar joylash*, *Xabarlarni tahrirlash*, *Xabarlarni o'chirish*.
3. Kanal ID: ochiq kanal bo'lsa `@kanal_nomi`. Yopiq kanal bo'lsa `-100...` raqami (masalan, kanaldan biror xabarni [@userinfobot](https://t.me/userinfobot) ga forward qilib bilasiz).
4. O'z Telegram ID raqamingiz: botni ishga tushirgach unga `/start` yozing. Admin bo'lmasangiz, bot ID raqamingizni yozib beradi. Yoki [@userinfobot](https://t.me/userinfobot).

## 2. Serverda `.env` ga yozing

```env
TELEGRAM_BOT_TOKEN="123456:ABC..."
TELEGRAM_CHANNEL_ID="@kanal_nomi"
TELEGRAM_ADMIN_IDS="123456789"
SITE_URL="https://sizning-sayt.uz"
SITE_INTERNAL_URL="http://localhost:3000"
REVALIDATE_SECRET="openssl rand -hex 24 natijasi"
```

`REVALIDATE_SECRET` sayt va bot uchun bitta `.env` da bo'lishi kerak: bot telefon qo'shganda sayt keshini darhol yangilaydi. Bo'lmasa telefon saytda 1 soatgacha kechikib chiqishi mumkin.

## 3. Yangilash va ishga tushirish (VPS)

```bash
cd /sayt/papkasi
git pull
npm install
npx prisma migrate deploy   # yangi ustun: kanal e'lonlari ID'si
npm run build               # saytga yangi /api/revalidate qo'shildi
pm2 restart phone-bazaar    # saytni qayta ishga tushirish (nomi sizda boshqacha bo'lishi mumkin)

# Botni alohida jarayon sifatida:
pm2 start npm --name phone-bot -- run bot
pm2 save
pm2 logs phone-bot          # "Bot ishga tushdi: @..." chiqishi kerak
```

**systemd** ishlatsangiz (`/etc/systemd/system/phone-bot.service`):

```ini
[Unit]
Description=Phone Bazaar Telegram boti
After=network.target postgresql.service

[Service]
WorkingDirectory=/sayt/papkasi
ExecStart=/usr/bin/npm run bot
Restart=always
RestartSec=5
User=www-data

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now phone-bot
journalctl -u phone-bot -f
```

Bot **long polling** bilan ishlaydi: domen, webhook yoki ochiq port kerak emas. Bir token bilan faqat **bitta** bot jarayoni ishlashi kerak (aks holda Telegram 409 xato beradi).

## 4. Botdan foydalanish

| Tugma / buyruq | Nima qiladi |
| --- | --- |
| ➕ Yangi telefon, `/yangi` yoki shunchaki rasm yuborish | Rasm → nom → brend → narx → xotira → rang → holat → tavsif → ko'rib chiqish → **E'lon qilish** |
| 📋 Ro'yxat, `/royxat` | Oxirgi 20 ta telefon. Birini tanlab: **Sotildi**, **Yana sotuvda**, **O'chirish** |
| Telefon nomini yozish | Shu nom bo'yicha qidiradi |
| `/bekor` | Joriy ishni bekor qiladi |

- Rasmlar 1–10 ta, albom qilib yuborsa ham bo'ladi. Fayl emas, oddiy rasm qilib yuboring.
- Narx: `12 500 000`, `12500000`, `12,5 mln` yoki `850 ming`.
- E'lon qilishdan oldin **✏️ Tahrirlash** bilan istalgan maydonni o'zgartirish mumkin.
- Bitta rasmli e'longa "Saytda ko'rish" va "Admin bilan bog'lanish" tugmalari qo'shiladi. Bir nechta rasmli (albom) e'longa Telegram tugma qo'yishga ruxsat bermaydi, shuning uchun havolalar matnda bo'ladi.
- Admin username'i sayt admin panelidagi **Sozlamalar** dan olinadi.
- Bot qo'shgan telefonni admin panelda ham tahrirlash mumkin (soni, eski narx, xususiyatlar va h.k.).
