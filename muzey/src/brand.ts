// Brend va yuridik ma'lumotlar — barchasi shu yerda, o'zingiznikiga almashtiring.
export const BRAND = {
  name: 'Galereyam',
  domain: 'example.uz',
  instagram: '@galereyam',
  telegram: 'galereyam',
  seller: {
    name: '«KOMPANIYA NOMI» MCHJ',
    tin: '000000000',
    address: 'Shahar, viloyat',
    email: 'support@example.uz',
    telegram: 'SupportAdmin',
  },
  // Foydalanuvchilar soni: haqiqiy statistika bo'lsa yozing, 0 bo'lsa blok ko'rinmaydi.
  audience: 0,
  paymentProvider: 'To‘lov tashkiloti ma’lumotlari shu yerda ko‘rsatiladi (nomi, manzili, litsenziya raqami).',
}

// Narxlar (so'm). Asl saytda: oddiy 17 000 / 90 kun, 1 yil 59 000; sahnali 25 000 / 89 000; to'y 97 000 / 347 000.
export const PRICING = {
  days: 90,
  plans: {
    simple: { short: 17000, year: 59000 },
    themed: { short: 25000, year: 89000 },
    wedding: { short: 97000, year: 347000 },
  },
}

export const LIMITS = { maxImages: 30, maxVideos: 5, maxVideoMb: 10 }

// Sharhlar: haqiqiy mijozlar sharhlari bilan almashtiring. sample: true bo'lsa, "namuna" belgisi chiqadi.
export const REVIEWS: { name: string; text: string; rating: number; sample?: boolean }[] = [
  { name: 'Mijoz ismi', text: 'Turmush o‘rtog‘imga sovg‘a qildim, juda xursand bo‘ldi!', rating: 5, sample: true },
  { name: 'Mijoz ismi', text: 'Kursdoshlar bilan o‘tgan damlarni bitta muzeyga yig‘dik.', rating: 5, sample: true },
  { name: 'Mijoz ismi', text: 'Onamga tug‘ilgan kuniga yubordim — yig‘lab yubordilar ♥', rating: 5, sample: true },
  { name: 'Mijoz ismi', text: 'QR kodni gul ichiga solib berdim, juda chiroyli chiqdi.', rating: 5, sample: true },
  { name: 'Mijoz ismi', text: 'Ichida yurish juda qiziq ekan, bolalarga ham yoqdi.', rating: 5, sample: true },
]

// Artifact manzili: ulashiladigan havola shu manzil + #m-... bo'ladi.
export const SHARE_BASE = import.meta.env.VITE_SELFHOST === '1'
  ? location.origin + location.pathname // VPS versiyasi: sayt qayerda ochilgan bo'lsa, o'sha manzil
  : 'https://claude.ai/artifact/Gnxdk5JqGUyTQhNFCL33mD'
