import { Fragment, useMemo, useState } from 'react'
import { IconPlus } from '@tabler/icons-react'
import { ACCOUNTS, CHART, TYPE_LABEL, getAccount, type AccountType } from '../core/accounts'
import { CHAPTERS } from '../core/bhms21'
import { fmtMoney, type BankAccount, type Counterparty, type Item } from '../core/engine'
import { uid, useStore } from '../store'
import { Pill, Button, Card, Empty, Field, MoneyInput, PageHeader, Tabs, td, th, type Tone } from '../ui'

type Tab = 'cp' | 'items' | 'banks' | 'accounts'

export function Catalogs() {
  const [tab, setTab] = useState<Tab>('cp')
  return (
    <>
      <PageHeader title="Ma'lumotnomalar" sub="Hujjatlarda ishlatiladigan kontragentlar, tovarlar va hisobvaraqlar" />
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          ['cp', 'Kontragentlar'],
          ['items', 'Nomenklatura'],
          ['banks', 'Bank hisoblari'],
          ['accounts', 'Hisobvaraqlar rejasi'],
        ]}
      />
      {tab === 'cp' && <Counterparties />}
      {tab === 'items' && <Items />}
      {tab === 'banks' && <Banks />}
      {tab === 'accounts' && <Accounts />}
    </>
  )
}

function Counterparties() {
  const { state, upsert } = useStore()
  const saveCounterparty = (c: Counterparty) => upsert('counterparties', c)
  const [edit, setEdit] = useState<Counterparty | null>(null)
  const [err, setErr] = useState('')

  const submit = () => {
    if (!edit) return
    if (!edit.name.trim()) return setErr('Nomini kiriting')
    if (!/^\d{9}$/.test(edit.inn)) return setErr("STIR 9 ta raqamdan iborat bo'lishi kerak")
    saveCounterparty({ ...edit, name: edit.name.trim() })
    setEdit(null)
    setErr('')
  }

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button variant="primary" onClick={() => setEdit({ id: uid(), name: '', inn: '', phone: '' })}>
          <IconPlus size={15} /> Kontragent
        </Button>
      </div>
      {edit && (
        <Card className="mb-4 p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Nomi">
              <input autoFocus value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder='"Misol Savdo" MChJ' />
            </Field>
            <Field label="STIR">
              <input inputMode="numeric" maxLength={9} value={edit.inn} onChange={(e) => setEdit({ ...edit, inn: e.target.value.replace(/\D/g, '') })} placeholder="301234567" />
            </Field>
            <Field label="Telefon">
              <input value={edit.phone ?? ''} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} placeholder="+998 90 123 45 67" />
            </Field>
          </div>
          {err && <p className="mt-2 text-[13px] text-[var(--bad)]">{err}</p>}
          <div className="mt-3 flex gap-2">
            <Button variant="primary" onClick={submit}>
              Saqlash
            </Button>
            <Button variant="ghost" onClick={() => (setEdit(null), setErr(''))}>
              Bekor qilish
            </Button>
          </div>
        </Card>
      )}
      <Card className="overflow-x-auto">
        {state.counterparties.length === 0 ? (
          <Empty title="Kontragent qo'shing" text="Xaridor va yetkazib beruvchilar shu yerda saqlanadi." />
        ) : (
          <table className="w-full min-w-[520px] text-[13px]">
            <thead>
              <tr>
                <th className={th}>Nomi</th>
                <th className={th}>STIR</th>
                <th className={th}>Telefon</th>
              </tr>
            </thead>
            <tbody>
              {state.counterparties.map((c) => (
                <tr key={c.id} className="cursor-pointer hover:bg-[var(--hover)]" onClick={() => setEdit(c)}>
                  <td className={`${td} font-medium`}>{c.name}</td>
                  <td className={td}>{c.inn}</td>
                  <td className={`${td} text-[var(--ink-2)]`}>{c.phone}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  )
}

function Items() {
  const { state, upsert, ledger } = useStore()
  const saveItem = (i: Item) => upsert('items', i)
  const [edit, setEdit] = useState<Item | null>(null)
  const [err, setErr] = useState('')

  const submit = () => {
    if (!edit) return
    if (!edit.name.trim()) return setErr('Nomini kiriting')
    if (!edit.unit.trim()) return setErr("O'lchov birligini kiriting")
    saveItem({ ...edit, name: edit.name.trim() })
    setEdit(null)
    setErr('')
  }

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button variant="primary" onClick={() => setEdit({ id: uid(), name: '', kind: 'goods', unit: 'dona', price: 0, vatRate: 12 })}>
          <IconPlus size={15} /> Tovar yoki xizmat
        </Button>
      </div>
      {edit && (
        <Card className="mb-4 p-4">
          <div className="grid gap-3 sm:grid-cols-5">
            <Field label="Nomi" className="sm:col-span-2">
              <input autoFocus value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="Guruch, 25 kg" />
            </Field>
            <Field label="Turi">
              <select value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value as Item['kind'] })}>
                <option value="goods">Tovar</option>
                <option value="service">Xizmat</option>
              </select>
            </Field>
            <Field label="Birligi">
              <input value={edit.unit} onChange={(e) => setEdit({ ...edit, unit: e.target.value })} />
            </Field>
            <Field label="Sotuv narxi">
              <MoneyInput value={edit.price} onChange={(price) => setEdit({ ...edit, price })} />
            </Field>
          </div>
          {err && <p className="mt-2 text-[13px] text-[var(--bad)]">{err}</p>}
          <div className="mt-3 flex gap-2">
            <Button variant="primary" onClick={submit}>
              Saqlash
            </Button>
            <Button variant="ghost" onClick={() => (setEdit(null), setErr(''))}>
              Bekor qilish
            </Button>
          </div>
        </Card>
      )}
      <Card className="overflow-x-auto">
        {state.items.length === 0 ? (
          <Empty title="Nomenklatura bo'sh" text="Sotadigan va sotib oladigan tovar va xizmatlaringizni qo'shing." />
        ) : (
          <table className="w-full min-w-[560px] text-[13px]">
            <thead>
              <tr>
                <th className={th}>Nomi</th>
                <th className={th}>Turi</th>
                <th className={`${th} text-right`}>Qoldiq</th>
                <th className={`${th} text-right`}>Sotuv narxi</th>
                <th className={th}>QQS</th>
              </tr>
            </thead>
            <tbody>
              {state.items.map((i) => {
                const s = ledger.stock.get(i.id)
                return (
                  <tr key={i.id} className="cursor-pointer hover:bg-[var(--hover)]" onClick={() => setEdit(i)}>
                    <td className={`${td} font-medium`}>{i.name}</td>
                    <td className={td}>{i.kind === 'goods' ? <Pill>Tovar</Pill> : <Pill tone="accent">Xizmat</Pill>}</td>
                    <td className={`${td} num`}>{i.kind === 'goods' ? `${s?.qty ?? 0} ${i.unit}` : '—'}</td>
                    <td className={`${td} num`}>{fmtMoney(i.price)}</td>
                    <td className={td}>{i.vatRate}%</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>
    </>
  )
}

function Banks() {
  const { state, upsert } = useStore()
  const [edit, setEdit] = useState<BankAccount | null>(null)
  const [err, setErr] = useState('')
  const submit = () => {
    if (!edit) return
    if (!edit.name.trim()) return setErr('Bank nomini kiriting')
    upsert('banks', { ...edit, name: edit.name.trim() })
    setEdit(null)
    setErr('')
  }
  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button variant="primary" onClick={() => setEdit({ id: uid(), name: '', number: '' })}>
          <IconPlus size={15} /> Bank hisobi
        </Button>
      </div>
      {edit && (
        <Card className="mb-4 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Bank va hisob nomi">
              <input autoFocus value={edit.name} onChange={(e) => (setEdit({ ...edit, name: e.target.value }), setErr(''))} placeholder="Kapitalbank (asosiy)" />
            </Field>
            <Field label="Hisob raqami">
              <input value={edit.number} onChange={(e) => setEdit({ ...edit, number: e.target.value })} placeholder="2020 8000 ..." />
            </Field>
          </div>
          {err && <p className="mt-2 text-[13px] text-[var(--bad)]">{err}</p>}
          <div className="mt-3 flex gap-2">
            <Button variant="primary" onClick={submit}>
              Saqlash
            </Button>
            <Button variant="ghost" onClick={() => (setEdit(null), setErr(''))}>
              Bekor qilish
            </Button>
          </div>
        </Card>
      )}
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-[13px]">
          <thead>
            <tr>
              <th className={th}>Nomi</th>
              <th className={th}>Hisob raqami</th>
            </tr>
          </thead>
          <tbody>
            {state.banks.map((b) => (
              <tr key={b.id} className="cursor-pointer hover:bg-[var(--hover)]" onClick={() => setEdit(b)}>
                <td className={`${td} font-medium`}>{b.name}</td>
                <td className={td}>{b.number}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  )
}

const TYPE_TONE: Record<AccountType, Tone> = { A: 'accent', KA: 'violet', P: 'ok', KP: 'violet', T: 'warn', BT: 'neutral' }

/** 21-sonli BHMS hisobvaraqlar rejasi: boblar, guruhlar, subschyotlar va joriy qoldiq. */
function Accounts() {
  const { ledger } = useStore()
  const [q, setQ] = useState('')
  const [chapter, setChapter] = useState<string>('all')
  const [onlyUsed, setOnlyUsed] = useState(false)

  // Har bir schyot qoldig'i (Дт − Кт) va guruhlar bo'yicha jami.
  const bal = useMemo(() => {
    const m = new Map<string, number>()
    const used = new Set<string>()
    for (const e of ledger.entries) {
      m.set(e.debit, (m.get(e.debit) ?? 0) + e.amount)
      m.set(e.credit, (m.get(e.credit) ?? 0) - e.amount)
      used.add(e.debit).add(e.credit)
    }
    for (const [code, v] of [...m]) {
      const g = getAccount(code)?.parent
      if (g) m.set(g, (m.get(g) ?? 0) + v)
    }
    for (const c of [...used]) {
      const g = getAccount(c)?.parent
      if (g) used.add(g)
    }
    return { m, used }
  }, [ledger.entries])

  const s = q.trim().toLowerCase()
  const rows = CHART.filter(
    (a) =>
      (chapter === 'all' || a.chapter === chapter) &&
      (!onlyUsed || bal.used.has(a.code)) &&
      (!s || a.code.startsWith(s) || a.name.toLowerCase().includes(s) || (a.parent && getAccount(a.parent)?.name.toLowerCase().includes(s))),
  )
  const balText = (v: number | undefined) => (!v ? '' : v > 0 ? `Дт ${fmtMoney(v)}` : `Кт ${fmtMoney(-v)}`)

  let lastHead = ''
  return (
    <>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <Field label="Qidirish" className="min-w-60 flex-1">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Kod yoki nomi: 4010, tovar, kredit..." />
        </Field>
        <Field label="Bob" className="w-72">
          <select value={chapter} onChange={(e) => setChapter(e.target.value)}>
            <option value="all">Barcha boblar</option>
            {CHAPTERS.map((c, i) => (
              <option key={c} value={c}>
                {i + 1}-bob. {c}
              </option>
            ))}
          </select>
        </Field>
        <label className="flex items-center gap-2 pb-2 text-[13px]">
          <input type="checkbox" checked={onlyUsed} onChange={(e) => setOnlyUsed(e.target.checked)} /> Faqat ishlatilganlar
        </label>
      </div>
      <p className="mb-3 text-xs text-[var(--ink-3)]">
        21-sonli BHMS · {CHART.length} ta schyot, shundan {ACCOUNTS.length} tasiga provodka yoziladi. Provodka faqat subschyotlarga yoziladi, guruh qatori ularning jamini ko'rsatadi.
      </p>
      <Card className="overflow-x-auto">
        {rows.length === 0 ? (
          <Empty title="Schyot topilmadi" text="Boshqa kod yoki nom bilan qidirib ko'ring." />
        ) : (
          <table className="w-full min-w-[720px] text-[13px]">
            <thead>
              <tr>
                <th className={`${th} w-20`}>Kod</th>
                <th className={th}>Nomi</th>
                <th className={`${th} w-36`}>Turi</th>
                <th className={`${th} w-28`}>Analitika</th>
                <th className={`${th} w-44 text-right`}>Qoldiq</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => {
                const head = `${a.chapter}|${a.section}`
                const showHead = head !== lastHead
                lastHead = head
                return (
                  <Fragment key={a.code}>
                    {showHead && (
                      <tr>
                        <td colSpan={5} className="border-t border-[var(--line)] bg-[var(--side)] px-3 py-2 text-xs font-semibold tracking-wide text-white uppercase">
                          {CHAPTERS.indexOf(a.chapter as (typeof CHAPTERS)[number]) + 1}-bob. {a.chapter}
                          {a.section && <span className="font-normal normal-case text-white/70"> · {a.section}</span>}
                        </td>
                      </tr>
                    )}
                    <tr className={a.group ? 'bg-[var(--head)]' : ''}>
                      <td className={`${td} ${a.group ? 'font-semibold' : 'pl-6'}`}>{a.code}</td>
                      <td className={`${td} ${a.group ? 'font-semibold' : 'text-[var(--ink-2)]'}`}>{a.name}</td>
                      <td className={td}>
                        <Pill tone={TYPE_TONE[a.type]}>{TYPE_LABEL[a.type]}</Pill>
                      </td>
                      <td className={`${td} text-[var(--ink-2)]`}>{a.analytics === 'counterparty' ? 'Kontragent' : a.analytics === 'item' ? 'Tovar' : ''}</td>
                      <td className={`${td} num ${a.group ? 'font-semibold' : ''}`}>{balText(bal.m.get(a.code))}</td>
                    </tr>
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>
    </>
  )
}
