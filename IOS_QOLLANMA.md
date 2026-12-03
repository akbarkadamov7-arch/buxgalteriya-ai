# Buxgalter.AI: iOS ilovasini (IPA) olish

IPA GitHub Actions'dagi bepul macOS serverda yig'iladi va sizning sertifikatingiz bilan imzolanadi.
Sertifikat GitHub'ning yashirin sozlamalarida (Secrets) saqlanadi, kodga yozilmaydi.

## 1. GitHub'da yopiq repozitoriy yarating

github.com → **New repository** → nomi: `buxgalter-ai` → **Private** → **Create repository**.
Repozitoriy manzilini nusxalang (masalan `https://github.com/LOGIN/buxgalter-ai.git`).

## 2. Sertifikat va profilni Secrets'ga qo'shing

Repozitoriy → **Settings → Secrets and variables → Actions → New repository secret**. Uchta secret kerak:

| Nomi | Qiymati |
|---|---|
| `IOS_P12_BASE64` | .p12 sertifikat, base64 ko'rinishida |
| `IOS_P12_PASSWORD` | .p12 paroli |
| `IOS_PROFILE_BASE64` | .mobileprovision profil, base64 ko'rinishida |

Base64 ni olish uchun PowerShell'da (yo'lni o'zingiznikiga almashtiring). Natija buferga nusxalanadi, uni secret qiymatiga joylang:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\yol\sertifikat.p12")) | Set-Clipboard
```

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\yol\profil.mobileprovision")) | Set-Clipboard
```

Bundle ID, Team ID va imzo turi (App Store, Ad Hoc, Enterprise yoki Development) **profilning o'zidan avtomatik aniqlanadi**.
Ad Hoc / Development profilda ilova faqat profilga qo'shilgan iPhone'larga o'rnatiladi.

## 3. Yig'ish

Kod `main` tarmog'iga yuborilganda yig'ish o'zi boshlanadi. Qo'lda: repozitoriy → **Actions → iOS IPA → Run workflow**.
Taxminan 10–15 daqiqa. Tugagach, o'sha yig'ish sahifasining pastida **Artifacts → Buxgalter.AI-ipa** ni yuklab oling (ichida `.ipa`).

Secretlar qo'shilmagan bo'lsa, imzosiz `...-unsigned.ipa` yig'iladi: uni Sideloadly yoki AltStore bilan o'rnatish mumkin.

## 4. iPhone'ga o'rnatish

- **Enterprise / Ad Hoc / Development:** Sideloadly, AltStore, Apple Configurator yoki MDM orqali.
- **App Store profil:** IPA ni Transporter ilovasi bilan App Store Connect'ga yuklab, TestFlight orqali o'rnating.

## Ma'lumotlar

Ilova internetsiz ishlaydi, ma'lumotlar iPhone'ning o'zida saqlanadi.
Hozircha iPhone'da Excel/zaxira faylni yuklab olish ishlamaydi (iOS'da fayl saqlash uchun alohida ruxsat qo'shilishi kerak);
hisobotni ko'rish, chop etish va bank ko'chirmasini yuklash ishlaydi.
