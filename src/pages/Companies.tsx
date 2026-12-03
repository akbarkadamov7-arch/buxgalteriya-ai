import { useMemo, useState } from 'react'
import { IconBuildingStore, IconCheck, IconPencil, IconPlus, IconTrash } from '@tabler/icons-react'
import { balance, buildLedger, fmtShort } from '../core/engine'
import { useStore, type Company, type State } from '../store'
import { Button, Field, Modal, PageHeader, Pill, go, toast } from '../ui'

export const EMPTY_COMPANY: Company = { name: '', inn: '', vatPayer: true, taxRegime: 'umumiy' }

export function initials(name: string): string {
  const words = name.replace(/["'«»]/g, '').split(/\s+/).filter((w) => w && !/^(mchj|ooo|yatt|aj|xk)$/i.test(w))
  return (words[0]?.[0] ?? 'F').toUpperCase() + (words[1]?.[0] ?? '').toUpperCase()
}

export function validateCompany(c: Company): string | null {
  if (!c.name.trim()) return 'Firma nomini kiriting'
  if (!/^\d{9}$/.test(c.inn)) return "STIR 9 ta raqamdan iborat bo'lishi kerak"
  if (c.mfo && !/^\d{5}$/.test(c.mfo)) return "MFO 5 ta raqamdan iborat bo'lishi kerak"
  return null
}

/** Firma rekvizitlari formasi: yangi firma qo'shish va tahrirlash uchun bitta forma. */
export function CompanyForm({ value, onChange }: { value: Company; onChange: (c: Company) => void }) {
  const set = (p: Partial<Company>) => onChange({ ...value, ...p })
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Firma nomi" className="sm:col-span-2">
        <input value={value.name} onChange={(e) => set({ name: e.target.value })} placeholder='"Yangi Savdo" MChJ' />
      </Field>
      <Field label="STIR" hint="9 ta raqam">
        <input inputMode="numeric" maxLength={9} value={value.inn} onChange={(e) => set({ inn: e.target.value.replace(/\D/g, '') })} placeholder="301234567" />
      </Field>
      <Field label="Soliq rejimi">
        <select value={value.taxRegime ?? 'umumiy'} onChange={(e) => set({ taxRegime: e.target.value as Company['taxRegime'] })}>
          <option value="umumiy">Umumiy (foyda solig'i)</option>
          <option value="aylanma">Aylanmadan olinadigan soliq</option>
        </select>
      </Field>
      <Field label="Yuridik manzil" className="sm:col-span-2">
        <input value={value.address ?? ''} onChange={(e) => set({ address: e.target.value })} placeholder="Toshkent sh., ... ko'chasi, 1" />
      </Field>
      <Field label="Rahbar">
        <input value={value.director ?? ''} onChange={(e) => set({ director: e.target.value })} placeholder="F.I.Sh." />
      </Field>
      <Field label="Bosh buxgalter">
        <input value={value.accountant ?? ''} onChange={(e) => set({ accountant: e.target.value })} placeholder="F.I.Sh." />
      </Field>
      <Field label="Telefon">
        <input value={value.phone ?? ''} onChange={(e) => set({ phone: e.target.value })} placeholder="+998 71 000 00 00" />
      </Field>
      <Field label="Bank nomi">
        <input value={value.bankName ?? ''} onChange={(e) => set({ bankName: e.target.value })} placeholder="Kapitalbank" />
      </Field>
      <Field label="Hisob raqami">
        <input value={value.account ?? ''} onChange={(e) => set({ account: e.target.value })} placeholder="2020 8000 ..." />
      </Field>
      <Field label="MFO" hint="5 ta raqam">
        <input inputMode="numeric" maxLength={5} value={value.mfo ?? ''} onChange={(e) => set({ mfo: e.target.value.replace(/\D/g, '') })} placeholder="01088" />
      </Field>
      <label className="flex items-center gap-2 text-[13px] sm:col-span-2">
        <input type="checkbox" checked={value.vatPayer} onChange={(e) => set({ vatPayer: e.target.checked })} /> QQS to'lovchi
      </label>
    </div>
  )
}

/** Yangi firma qo'shish yoki mavjudini tahrirlash oynasi. */
export function CompanyModal({ editId, onClose }: { editId?: string; onClose: () => void }) {
  const store = useStore()
  const existing = editId ? store.allCompanies.find((c) => c.id === editId)?.company : undefined
  const [c, setC] = useState<Company>(existing ?? EMPTY_COMPANY)
  const [err, setErr] = useState('')

  const save = () => {
    const e = validateCompany(c)
    if (e) return setErr(e)
    const dup = store.allCompanies.some((x) => x.id !== editId && x.company.inn === c.inn)
    if (dup) return setErr('Bu STIR bilan firma allaqachon bor')
    const clean = { ...c, name: c.name.trim() }
    if (editId) {
      store.updateCompany(editId, clean)
      toast("Firma ma'lumotlari saqlandi")
    } else {
      store.addCompany(clean)
      toast(`${clean.name} qo'shildi va tanlandi`)
      go('/')
    }
    onClose()
  }

  return (
    <Modal
      title={editId ? 'Firmani tahrirlash' : "Yangi firma qo'shish"}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button variant="primary" onClick={save}>
            <IconCheck size={16} /> {editId ? 'Saqlash' : "Firma qo'shish"}
          </Button>
        </>
      }
    >
      <CompanyForm value={c} onChange={(v) => (setC(v), setErr(''))} />
      {err && (
        <p role="alert" className="mt-3 rounded-lg bg-[var(--bad-bg)] px-3 py-2 text-[13px] text-[var(--bad)]">
          {err}
        </p>
      )}
      {!editId && <p className="mt-3 text-xs text-[var(--ink-3)]">Yangi firma bo'sh holda ochiladi: hisobvaraqlar rejasi va avtomatlashtirish qoidalari tayyor bo'ladi.</p>}
    </Modal>
  )
}

function CompanyCard({ s, active, onEdit, onDelete, canDelete }: { s: State; active: boolean; onEdit: () => void; onDelete: () => void; canDelete: boolean }) {
  const { switchCompany } = useStore()
  const money = useMemo(() => {
    const l = buildLedger(s.docs, s.items, s.rates)
    return balance(l.entries, '5110') + balance(l.entries, '5010')
  }, [s.docs, s.items, s.rates])
  const c = s.company
  return (
    <article className={`lift flex flex-col rounded-2xl border bg-[var(--panel)] p-5 ${active ? 'border-[var(--primary)] ring-2 ring-[var(--accent-bg)]' : 'border-[var(--line)]'}`}>
      <div className="flex items-start gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[var(--accent-bg)] text-[15px] font-semibold text-[var(--accent)]" aria-hidden="true">
          {initials(c.name)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[16px] font-semibold">{c.name}</h2>
          <div className="text-[13px] text-[var(--ink-3)]">STIR {c.inn}</div>
        </div>
        {active && <Pill tone="ok">Tanlangan</Pill>}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Pill tone="accent">{c.taxRegime === 'aylanma' ? "Aylanma solig'i" : 'Umumiy rejim'}</Pill>
        {c.vatPayer && <Pill tone="violet">QQS to'lovchi</Pill>}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
        <div>
          <dt className="text-[var(--ink-3)]">Pul mablag'lari</dt>
          <dd className="font-semibold">{fmtShort(money)}</dd>
        </div>
        <div>
          <dt className="text-[var(--ink-3)]">Hujjatlar</dt>
          <dd className="font-semibold">{s.docs.length} ta</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-[var(--ink-3)]">Rahbar</dt>
          <dd className="truncate">{c.director || '—'}</dd>
        </div>
      </dl>
      <div className="mt-auto flex gap-2 pt-4">
        {!active && (
          <Button variant="primary" className="flex-1" onClick={() => switchCompany(s.id)}>
            Tanlash
          </Button>
        )}
        <Button className={active ? 'flex-1' : ''} onClick={onEdit}>
          <IconPencil size={16} /> Tahrirlash
        </Button>
        {canDelete && (
          <Button variant="danger" aria-label={`${c.name} firmasini o'chirish`} onClick={onDelete}>
            <IconTrash size={16} />
          </Button>
        )}
      </div>
    </article>
  )
}

export function CompaniesPage() {
  const store = useStore()
  const [modal, setModal] = useState<{ editId?: string } | null>(null)
  const remove = (s: State) => {
    if (!window.confirm(`"${s.company.name}" firmasi va uning ${s.docs.length} ta hujjati o'chirilsinmi? Buni qaytarib bo'lmaydi. Avval zaxira nusxa olishni tavsiya qilamiz.`)) return
    store.deleteCompany(s.id)
    toast(`${s.company.name} o'chirildi`)
  }
  return (
    <>
      <PageHeader
        title="Firmalar"
        sub="Har bir firmaning hisobi alohida yuritiladi"
        actions={
          <Button variant="primary" onClick={() => setModal({})}>
            <IconPlus size={16} /> Yangi firma
          </Button>
        }
      />
      <div className="anim-stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {store.allCompanies.map((s) => (
          <CompanyCard key={s.id} s={s} active={s.id === store.state.id} canDelete={store.allCompanies.length > 1} onEdit={() => setModal({ editId: s.id })} onDelete={() => remove(s)} />
        ))}
        <button
          type="button"
          onClick={() => setModal({})}
          className="lift flex min-h-56 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--line-strong)] text-[var(--ink-2)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
        >
          <IconBuildingStore size={28} stroke={1.5} />
          <span className="text-[15px] font-medium">Yangi firma qo'shish</span>
        </button>
      </div>
      {modal && <CompanyModal editId={modal.editId} onClose={() => setModal(null)} />}
    </>
  )
}
