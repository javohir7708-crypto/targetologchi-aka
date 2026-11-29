# Targetologchi Aka by JAVOKHIR

Barcha uchun 100% bepul **Meta Ads + Google Ads + Telegram Hisobot** platformasi.

## 1. Lokal kompyuterda ishga tushirish

```bash
npm run build
npm start
```

Lokal rejimda baza avtomatik ravishda `server/data/targetologchi.db` (SQLite) faylida saqlanadi.

---

## 2. Bepul serverga chiqarish (GitHub + Neon.tech + Render.com)

### 1-qadam: Bepul PostgreSQL baza ochish (Neon.tech)
Render ning bepul tarifida mahalliy fayllar o‘chib ketmasligi uchun bepul bulutli baza ochamiz:
1. https://neon.tech saytida bepul ro‘yxatdan o‘ting (GitHub bilan kirish mumkin).
2. **Create project** → nomi masalan `targetologchi-aka` → **Connection string** (`postgresql://...`) ni nusxalab oling.

### 2-qadam: Kodni GitHub ga yuklash
Loyiha papkasida terminal ochib:
```bash
git init
git add .
git commit -m "Targetologchi Aka initial deploy"
git branch -M main
git remote add origin https://github.com/SIZNING_USERNAME/targetologchi-aka.git
git push -u origin main
```

### 3-qadam: Render.com da ishga tushirish
1. https://render.com ga GitHub orqali kiring → **New +** → **Web Service** → GitHub repozitoriyingizni tanlang.
2. Sozlamalar:
   - **Build Command:** `npm run render:build`
   - **Start Command:** `npm start`
   - **Instance Type:** `Free`
3. **Environment Variables** bo‘limiga qo‘shing:
   - `NODE_ENV` = `production`
   - `JWT_SECRET` = *(istalgan uzun maxfiy matn)*
   - `DATABASE_URL` = *(Neon.tech dan olgan `postgresql://...` manzil)*
   - `META_APP_ID` = `1677588087347406` *(yoki o‘zingizniki)*
   - `META_APP_SECRET` = *(Meta App Secret)*
   - `TELEGRAM_BOT_TOKEN` = *(Telegram Bot Token)*
   - `PUBLIC_BASE_URL` = `https://SIZNING-SAYT.onrender.com` *(Render bergan manzil)*
4. **Deploy Web Service** ni bosing!

### 4-qadam: Meta Developers & 24/7 Uyg‘oq saqlash
1. Render saytingiz ochilgach (masalan `https://targetologchi-aka.onrender.com`), **Meta Developers → Facebook Login for Business → Settings → Valid OAuth Redirect URIs** ga mana buni qo‘shing:
   ```text
   https://targetologchi-aka.onrender.com/api/oauth/meta/callback
   ```
2. Render bepul serveri 15 daqiqada uxlab qolmasligi uchun https://cron-job.org (yoki https://uptimerobot.com) da bepul hisob ochib, har **10 daqiqada** `https://targetologchi-aka.onrender.com/api/health` ga ping qo‘ying.
