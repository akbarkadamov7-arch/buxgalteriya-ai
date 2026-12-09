# Galereyam — o'z serveringizda (VPS)

Bu papka saytni Claude'siz, oddiy VPS'da ishlatish uchun:

- `www/` — tayyor sayt (`npm run build:selfhost` bilan yig'ilgan);
- `server.mjs` — kichik Node.js server, qo'shimcha paket kerak emas. U saytni beradi, muzeylarni saqlaydi,
  rasm va videolarni qabul qiladi, "birga sayr"ni ta'minlaydi;
- `galereyam.sh` — ishga tushirish, to'xtatish va yangilash.

Ma'lumotlar `data/` papkasida turadi: muzeylar, yuklangan fayllar va foydalanuvchi kalitlari. Yangilashda
bu papka o'chmaydi.

## O'rnatish (bir marta)

SSH orqali serverga kiring (yoki paneldagi "Web terminal"ni oching) va quyidagini yozing:

```bash
mkdir -p ~/galereyam && cd ~/galereyam
curl -fsSL https://codeload.github.com/akbarkadamov7-arch/buxgalteriya-ai/tar.gz/refs/heads/claude/sayt-tahlil-qayta-qurish-wvv9ez \
  | tar -xz --strip-components=3 --wildcards '*/muzey/selfhost/*'
echo "PORT=8080" > .env
./galereyam.sh start
```

`PORT` — hosting subdomeningiz yo'naltirilgan port. Uni hosting qo'llanmasidan bilib oling va `.env` ga
yozing. Agar `node` o'rnatilmagan bo'lsa, skript Node.js 20 ni `~/node` papkasiga o'zi o'rnatadi (root
kerak emas, taxminan 100 MB joy egallaydi).

Server qayta yonganda sayt o'zi ishga tushishi uchun paneldagi CRON bo'limiga quyidagi qatorni qo'shing:

```
@reboot cd ~/galereyam && ./galereyam.sh start
```

## Boshqarish

```bash
cd ~/galereyam
./galereyam.sh status    # ishlayaptimi
./galereyam.sh log       # oxirgi xabarlar
./galereyam.sh restart
./galereyam.sh update    # GitHub'dagi yangi versiyani olish (ma'lumotlar saqlanadi)
```

## Chegaralar

`.env` faylida o'zgartirish mumkin:

- `MAX_FILE_MB=40` — bitta rasm yoki video uchun eng katta hajm;
- `MAX_DISK_MB=1100` — barcha yuklangan fayllar uchun umumiy joy (diskingiz 2 GB bo'lsa, shundan oshirmang);
- `DATA_DIR` — ma'lumotlar papkasi.

## Qanday ishlaydi

Ichki tuzilishi oddiy:

- **Kim egasi ekanini aniqlash.** Har bir brauzer o'zi uchun tasodifiy id va maxfiy kalit yaratadi va
  `localStorage`da saqlaydi. Muzeyni faqat o'sha kalit egasi o'zgartira oladi yoki o'chira oladi.
- **Ulashish.** Havola sayt ochilgan manzil va `#m-...` dan iborat bo'ladi. Havolani olgan odam muzeyni
  ko'ra oladi, lekin o'zgartira olmaydi.
- **Birga sayr.** Ishtirokchilar bir-birining holatini SSE oqimi (`/api/room/<nom>`) orqali oladi, xona
  12 kishigacha sig'adi.
- **Kirish nuqtasi.** Sayt kodi `src/selfhost.ts` orqali shu serverga ulanadi. claude.ai'dagi versiyaga
  bu ta'sir qilmaydi.
