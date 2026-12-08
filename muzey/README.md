# Galereyam — rasmlardan 3D muzey (muzeycha.uz tahlili asosida qayta qurilgan)

## 1. Asl sayt tahlili (muzeycha.uz, 2026-12-07)

**Mahsulot:** foydalanuvchi telefonidagi surat va videolarni tanlaydi, ular brauzerdagi 3D galereya
devorlariga osiladi. Ichida yurib ko‘riladi, so‘ng yaqin kishiga havola yoki "yurakcha QR" sifatida
sovg‘a qilinadi. Asosiy kanal: Telegram Mini App (`utm_source=telegram_gate`).

**Texnologiya:** Laravel + Inertia.js + Vue 3, Tailwind CSS, Vite. Shriftlar: Manrope (matn) va
Fraunces (sarlavhalar, kursiv aksent). Media Cloudflare R2’da. Telegram WebApp skripti faqat Mini App
ichida yuklanadi. Google Analytics 4. Tarjimalar `/i18n/uz.*.js` faylida (~1 200 qator, uz/en/ru).

**Ranglar:** paper `#f6f1ea`, cream `#fbf8f3`, ink `#1f1b16`, muted `#6f665b`, line `#e4dbcf`,
rose `#e0485e`, rose-dark `#c23249`, rose-soft `#fde7ea`.

**Bosh sahifa tuzilishi:** til tanlash oynasi (uz/en/ru) → header (logo, til, "Kirish") → hero
("♥ Eng shaxsiy sovg‘a", "Rasmlaringizdan *kichkina muzey* yarating", 3 qadam) → rasm tanlash kartasi
(drag & drop, 30 rasm, 5 video, 10 MB) → "Allaqachon N kishi foydalanmoqda" → sharhlar karuseli →
footer (sotuvchi yuridik ma’lumotlari, oferta, maxfiylik, to‘lov tashkiloti, karta logolari).

**Asosiy oqim:** rasmlarni tanlash → muzeyni ko‘rish (sahna, qahramon: pingvin/odamcha, nom) →
to‘lov (Payme, Click, Uzum/Paynet, chet el kartasi lava.top, Rossiya SBP) → email bilan akkaunt →
sharh qoldirish → havola + yurakcha QR. Havola birinchi marta ochilgach muzey qulflanadi.

**Sahnalar:** Yorug‘, Qorong‘i, "Birga sayr" (ikki kishi bir vaqtda, chat bilan), Marry me,
To‘y taklifnomasi (sana, to‘yxona xaritasi, to‘yona kartasi).

**Narxlar:** oddiy 17 000 so‘m / 90 kun, 59 000 / 1 yil; sahnali 25 000 / 89 000;
to‘y 97 000 / 347 000; chet el kartasi $5–29 / yil.

## 2. Bu loyihada nima qurilgan

React 18 + TypeScript + Vite + Tailwind 4 + Three.js, to‘liq frontend:

- Til tanlash oynasi va uz/en/ru/tr tarjimalar (`src/i18n.tsx`)
- Bosh sahifa: hero, drag & drop tanlagich, sharhlar karuseli, "Qanday ishlaydi", sahnalar, narxlar, FAQ, footer
- Fayllarni tayyorlash: EXIF bo‘yicha burish, 2048 px gacha kichraytirish, limitlar (`src/media.ts`)
- Muharrir: muzey nomi, sahna (Yorug‘ / Qorong‘i / Atirgul / Klassik / Bog‘ / Kosmos / Marry me), asosiy rasm (★), qo‘shish/o‘chirish
- Ko'p qavatli bino (`src/museum/building.ts`): 2 qavat (15 tagacha rasm) yoki 3 qavat; markazda
  atrium va balkonlar, qavatlar orasida zinapoya, har qavatda ikki yon zal (o'rtasida ko'rgazma devori)
  va orqa zal. Asosiy rasm eng yuqori qavatdagi orqa zalda. Rasmlar qavatlarga teng taqsimlanadi;
  devorlarda faqat foydalanuvchi qo'ygan rasmlar bo'ladi (bo'sh devorlar bo'sh qoladi)
- 3D muzey (`src/museum/scene.ts`): nom yozilgan peshtoq, ramkalar, kechki
  sahnada iliq yorug‘lik, videolar 3 m ga yaqinlashganda o‘zi qo‘yiladi, devorlarga urilish,
  kompyuterda WASD + sichqoncha, telefonda chap tomon joystik + o‘ng tomon qarash;
  ekranda doimiy joystik (chap pastda) har qanday qurilmada ishlaydi. Personaj yurish
  yo‘nalishiga buriladi: orqaga yursa yuzi kameraga qaraydi
- Sahna bezaklari (`src/museum/decor.ts`): Klassik — marmar ustunlar; Bog‘ — daraxtlar va
  kapalaklar; Kosmos — yulduzlar, sayyoralar; Marry me — atirgul arkasi, o‘zingiz yozgan katta
  yozuv, royal, sharlar va oxirgi xonada yog‘adigan gulbarglar
- "Marry me" (`src/museum/proposal.ts`) — muzey emas, Istanbulda Bosfor ustidagi tom terrasasi
  (fon: `src/museum/istanbul.ts` — suv, ko‘chalar bo‘ylab zich uylar (derazalari yonib turadi),
  qirg‘oq yo‘lida yurib turgan mashina chiroqlari, Galata minorasi, paromlar, chag‘alaylar;
  atrofdagi shahar — jonli video (`public/bg/istanbul.mp4`, zaxira `istanbul.webm`, birinchi kadri
  `istanbul.jpg`): bulutlar suzadi, qushlar uchadi, kemalar yuradi, chiroqlar miltillaydi. Video
  Diego Delso suratidan (“Cuerno de Oro, Estambul, Turquía, 2024-09-28, DD 141-143 HDR”, Wikimedia
  Commons, CC BY-SA 4.0) sun’iy intellekt yordamida jonlantirilgan va uzilishsiz takrorlanadigan qilib
  ulangan; u ham CC BY-SA 4.0 ostida. Terrasani to‘liq o‘rab turgan silindrga yopishtirilgan (oldinda
  asl kadr, orqada ko‘zgudagi aksi — chok yo‘q), tepasi osmonga asta singib ketadi, suvda chiroqlar
  aksi; sahnada pastda muallif ko‘rsatiladi. `video-input/` — videoni yasash uchun ishlatilgan kesilgan
  rasmlar; osmon rangi suratga moslangan, sekin suzadigan bulutlar, havoda tuman; `src/museum/turkish.ts` —
  hilpiraydigan turk bayrog'i (jami 3 ta: terrasada, Galata tepasida, tepalikda), hilol oy va yulduz, mozaik fonarlar, kilim, turk choy stakanlari):
  shamlar to‘plamlari va oltin fonarlar yo‘lagi, oltin geometrik tagliklarda yig‘ilgan guldastalar,
  oltin nur bilan yonadigan egik ustunlar va chiroqchali simlar, tik turgan shisha ramkalardagi rasmlar,
  shisha va nurli yozuv taxtasi, osmonga ko‘tarilayotgan qog‘oz fonarlar, yurak shaklidagi shamlar va uzuk, gul arkasi ostida
  molbertdagi asosiy rasm, neon yozuv, ikki kishilik stol, royal
  - yurganda poldagi gulbarglar oyoq ostidan uchib tarqaladi, polaroidlar tebranadi (boshqa mehmonlar ham ta’sir qiladi); oy va uchar yulduzlar
  - uzukka yaqinlashganda quticha ochiladi va savol chiqadi: “Ha” yoki qochib yuradigan “Yo‘q”;
    “Ha” dan keyin mushaklar (yumaloq va yurak shaklida), yurakcha konfetti; birga sayrda sherikda ham
  - musiqa (`src/museum/music.ts`): tayyor yozuv — Klod Debyussi, “Clair de lune” (1905), pianinoda
    Laurens Goedhart ijrosi; yozuv public domain (Wikimedia Commons), fayl `public/music/clair-de-lune.mp3`;
    uzuk yonida ovozi balandlashadi; “Ha” dan keyin sokin kuy so‘nib, Iogann Pachelbelning “Kanon”i
    yangraydi (AQSh Harbiy havo kuchlari orkestri, Strolling Strings, 2004; AQSh hukumati asari — public
    domain, Wikimedia Commons; `public/music/canon.mp3`). Ovoz balandligi Web Audio orqali boshqariladi
    (iPhone'da ham sekin o‘zgaradi), umumiy kompressor, salyut paytida musiqa biroz pasayadi,
    mushak ovozi — haqiqiy salyut yozuvidan qirqilgan portlashlar (`public/music/fireworks.mp3`;
    Wikimedia Commons, “Fireworks in distance 1”, public domain; portlashlar bir xil balandlikka
    keltirilgan, gumburlashi kuchaytirilgan va shahar aks-sadosi qo‘shilgan),
  - “Ha” dan keyin: iPhone stikeri ko‘rinishidagi uzuk (oq hoshiyali 💍, “yopishtirilib” sakrab tushadi),
    oltin-pushti yaltiroq “Tabriklaymiz!” yozuvi va tagida tabrik — 10 soniya turadi,
    tepadagi ♫ tugmasi bilan o‘chiriladi
- Ulashish: havolani nusxalash, Web Share, yurak shaklidagi QR (PNG yuklab olish)

- Teksturalar (`src/museum/textures.ts`): kod ichida yasaladigan PBR teksturalar — rang, relyef (normal map)
  va yaltirash xaritasi: parket, terrasa taxtasi, marmar plitka, maysa, suvoq, tosh, mato. Devorlarda UV
  o'lchamga moslanadi (tekstura cho'zilmaydi); muhit aksi (environment) metall va shishada ko'rinadi
- Jonlilik (`src/museum/life.ts`): havodagi chang zarralari, personajlar ostidagi yumshoq soya; yorug' joylarda nur (bloom) effekti
- Personajlar (`src/museum/avatars.ts`): pingvin, odamcha yoki qahramonsiz; tanlansa kamera orqadan kuzatadi
- Saqlash va ulashish (`src/platform.ts`): Claude artifact hostida muzeylar `db` da
  (`museums/<egasi>/list/<id>`), rasm/videolar `assets` da saqlanadi. Havola: `#m-<egasi hex>-<id>`.
  Bosh sahifada "Muzeylarim" ro'yxati (ochish, o'chirish)
- Birga sayr (`src/components/Museum.tsx`): har muzeyning o'z `room` xonasi; mehmonlar bir-birining
  personajini va ismini ko'radi, chat yozadi, xabar personaj tepasida ham chiqadi. Xabarlar saqlanmaydi

Oddiy brauzerda (`npm run dev`) platforma yo'q: muzey faqat shu oynada turadi, birga sayr o'chiq.

**Hali yo‘q:** to‘lov integratsiyalari (Payme/Click), Telegram Mini App,
havola ochilgach muzeyni qulflash.

## 3. Brend

Boshqa kompaniyaning nomi va yuridik ma’lumotlari ishlatilmagan: barchasi `src/brand.ts` da
o‘rinbosar. Sharhlar "namuna" deb belgilangan; haqiqiy sharhlaringiz bilan almashtiring.
`audience: 0` bo‘lsa foydalanuvchilar soni ko‘rsatilmaydi.

## Ishga tushirish

```bash
cd muzey
npm install
npm run dev      # http://localhost:5174
npm run build    # dist/
```
