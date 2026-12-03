import { useState } from 'react'
import { IconBuildingStore, IconDownload, IconUpload } from '@tabler/icons-react'
import { useStore } from '../store'
import { Button, Card, Field, PageHeader, Pill, go } from '../ui'

export function SettingsPage() {
  const store = useStore()
  const { state } = store
  const [c, setC] = useState(state.company)
  const [rates, setRates] = useState(state.rates)
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)

  const flash = (tone: 'ok' | 'bad', text: string) => setMsg({ tone, text })

  const saveCompany = () => {
    if (!c.name.trim()) return flash('bad', 'Tashkilot nomini kiriting')
    if (!/^\d{9}$/.test(c.inn)) return flash('bad', "STIR 9 ta raqamdan iborat bo'lishi kerak")
    store.saveCompany({ ...c, name: c.name.trim() })
    flash('ok', 'Tashkilot ma\'lumotlari saqlandi')
  }

  const saveRates = () => {
    const ok = [rates.pit, rates.social, rates.profit].every((r) => Number.isFinite(r) && r >= 0 && r <= 100)
    if (!ok) return flash('bad', "Stavkalar 0 va 100 oralig'ida bo'lishi kerak")
    store.saveRates(rates)
    flash('ok', 'Soliq stavkalari saqlandi. Provodkalar qayta hisoblandi.')
  }

  const download = () => {
    const blob = new Blob([store.exportData()], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `buxgalter-${state.company.inn || 'zaxira'}-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const upload = async (f: File | undefined) => {
    if (!f) return
    const err = store.importData(await f.text())
    if (err) flash('bad', err)
    else flash('ok', `"${f.name}" yuklandi`)
  }


  return (
    <>
      <PageHeader title="Sozlamalar" />
      {msg && (
        <div role="status" className={`mb-4 rounded-xl px-4 py-2.5 text-[13px] ${msg.tone === 'ok' ? 'bg-[var(--ok-bg)] text-[var(--ok)]' : 'bg-[var(--bad-bg)] text-[var(--bad)]'}`}>
          {msg.text}
        </div>
      )}
      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Tashkilot" className="pb-5">
          <div className="grid gap-3 px-5">
            <Field label="Nomi">
              <input value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} />
            </Field>
            <Field label="STIR" hint="Bank ko'chirmasida kirim va chiqimni aniqlash uchun ishlatiladi">
              <input inputMode="numeric" maxLength={9} value={c.inn} onChange={(e) => setC({ ...c, inn: e.target.value.replace(/\D/g, '') })} />
            </Field>
            <label className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" checked={c.vatPayer} onChange={(e) => setC({ ...c, vatPayer: e.target.checked })} /> QQS to'lovchi
            </label>
            <div>
              <Button variant="primary" onClick={saveCompany}>
                Saqlash
              </Button>
            </div>
          </div>
        </Card>

        <Card title="Soliq stavkalari" className="pb-5">
          <div className="grid gap-3 px-5 sm:grid-cols-3">
            <Field label="JShDS, %">
              <input type="number" min={0} max={100} value={rates.pit} onChange={(e) => setRates({ ...rates, pit: Number(e.target.value) })} />
            </Field>
            <Field label="Ijtimoiy soliq, %">
              <input type="number" min={0} max={100} value={rates.social} onChange={(e) => setRates({ ...rates, social: Number(e.target.value) })} />
            </Field>
            <Field label="Foyda solig'i, %">
              <input type="number" min={0} max={100} value={rates.profit} onChange={(e) => setRates({ ...rates, profit: Number(e.target.value) })} />
            </Field>
          </div>
          <p className="px-5 pt-2 text-xs text-[var(--ink-3)]">Qonunchilik o'zgarsa shu yerda yangilang. QQS stavkasi har bir tovar va hujjat qatorida tanlanadi.</p>
          <div className="px-5 pt-3">
            <Button variant="primary" onClick={saveRates}>
              Saqlash
            </Button>
          </div>
        </Card>

        <Card title="Firmalar" className="pb-5">
          <div className="px-5 text-[13px] text-[var(--ink-2)]">
            Hozir {store.companies.length} ta firma bor. Yangi firma qo'shish, rekvizitlarni tahrirlash va o'chirish "Firmalar" sahifasida.
          </div>
          <div className="flex flex-wrap items-center gap-2 px-5 pt-3">
            <Pill tone="ok">{state.company.name}</Pill>
            <Button className="ml-auto" onClick={() => go('/firmalar')}>
              <IconBuildingStore size={16} /> Firmalarni boshqarish
            </Button>
          </div>
        </Card>

        <Card title="Zaxira nusxa" className="pb-5">
          <div className="px-5 text-[13px] text-[var(--ink-2)]">
            Ma'lumotlar shu kompyuterda saqlanadi. Muntazam zaxira nusxa oling: fayl boshqa kompyuterga ko'chirish uchun ham ishlaydi.
          </div>
          <div className="flex flex-wrap gap-2 px-5 pt-3">
            <Button onClick={download}>
              <IconDownload size={16} /> Zaxira nusxa olish
            </Button>
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--panel)] px-3.5 py-2 text-[13px] font-medium hover:bg-[var(--hover)]">
              <IconUpload size={16} /> Zaxiradan tiklash
              <input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => (upload(e.target.files?.[0]), (e.target.value = ''))} />
            </label>
            <Button
              variant="danger"
              onClick={() => window.confirm("Namunaviy \"Golden Trade\" tashkiloti boshlang'ich holatiga qaytarilsinmi? Undagi o'zgarishlar o'chadi.") && (store.resetDemo(), flash('ok', 'Namuna qayta yuklandi'))}
            >
              Namunani qayta yuklash
            </Button>
          </div>
        </Card>
      </div>
    </>
  )
}
