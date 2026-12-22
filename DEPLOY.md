# Serverga qo'yish (Ubuntu/Debian VPS)

Kerak: Node.js 20+, PostgreSQL (yoki Neon/Supabase), nginx, pm2, git. Subdomen A-yozuvi server IP'siga qaratilgan bo'lsin.

1. **Kod**: `git clone https://github.com/Aslbek3/sukuna_2.git && cd sukuna_2 && npm install`
2. **.env**: `cp .env.example .env`, `nano .env` va to'ldiring: `DATABASE_URL`, `MINIAPP_URL` (https subdomen), `REVALIDATE_SECRET` (`openssl rand -hex 24`), `NEXT_PUBLIC_BOT_USERNAME`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ADMIN_IDS`, `TELEGRAM_CHANNEL_ID`, `SITE_INTERNAL_URL=http://localhost:3000`. Token faqat serverda turadi.
3. **Zaxira** (mavjud baza bo'lsa, majburiy): `./deploy/backup.sh`
4. **Build** (migratsiyani ham bajaradi): `npm run build`
5. **Ishga tushirish**: `pm2 start deploy/ecosystem.config.cjs && pm2 save && pm2 startup`
6. **nginx + https**: `deploy/nginx.conf.example` ni `/etc/nginx/sites-available/miniapp` ga nusxalab, domenni yozing, `ln -s` bilan yoqing, `sudo nginx -t && sudo systemctl reload nginx`, keyin `sudo certbot --nginx -d <subdomen>`.
7. **BotFather**: `/mybots` → bot → Bot Settings → Configure Mini App (yoki Menu Button) → `MINIAPP_URL`.
8. **Tekshirish** (haqiqiy Telegram'da): bot `/start`, Mini App ochilishi, Admin tabi (faqat superadmin), sotuvchi havolasi, telefon qo'shish, kanalga e'lon, «Sotuvchiga yozish».

Yangilash: `git pull && npm install && ./deploy/backup.sh && npm run build && pm2 restart all`.
Loglar: `pm2 logs phone-bot`. Bir token bilan faqat bitta bot jarayoni bo'lsin.
