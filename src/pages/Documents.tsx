import { useDeferredValue, useMemo, useState } from 'react'
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconArrowsExchange,
  IconCheck,
  IconChecks,
  IconCircleCheck,
  IconFileCheck,
  IconFileText,
  IconFilePencil,
  IconPlus,
  IconPrinter,
  IconTrash,
  IconX,
} from '@tabler/icons-react'
import { ASSET_ACCOUNTS, accountName, depreciationAccount, hasCounterparty } from '../core/accounts'
import {
  DOC_TYPES,
  corrOf,
  docTotals,
  fmtMoney,
  fmtQty,
  isBankDoc,
  lineNet,
  lineVat,
  previewDoc,
  sortDocs,
  validateDoc,
  type Doc,
  type DocLine,
  type DocType,
  type ManualLine,
  type TaxKind,
} from '../core/engine'
import { useStore } from '../store'
import { AccountOptions, Button, Card, Empty, Field, Kpi, MoneyInput, PageHeader, Pill, TableWrap, Tabs, fmtDate, fmtPeriod, go, rowLink, table, td, th, toast } from '../ui'

// ---------------- ro'yxat ----------------

type DocTab = 'all' | 'drafts' | 'sale' | 'purchase' | 'stock' | 'asset' | 'payroll' | 'ops'

const TAB_TYPES: Record<DocTab, DocType[]> = {
  all: Object.keys(DOC_TYPES) as DocType[],
  drafts: Object.keys(DOC_TYPES) as DocType[],
  sale: ['sale'],
  purchase: ['purchase'],
  stock: ['writeOff', 'stockIn'],
  asset: ['assetIn'],
  payroll: ['payroll'],
  ops: ['manual', 'monthClose'],
}

const NEW_BUTTONS: Record<DocTab, DocType[]> = {
  all: ['sale', 'purchase'],
  drafts: ['sale', 'purchase'],
  sale: ['sale'],
  purchase: ['purchase'],
  stock: ['writeOff', 'stockIn'],
  asset: ['assetIn'],
  payroll: ['payroll'],
  ops: ['manual', 'monthClose'],
}

export function DocumentsPage({ initialTab = 'all', query }: { initialTab?: DocTab; query?: string }) {
  const { state, ledger } = useStore()
  const [tab, setTab] = useState<DocTab>(initialTab)
  const posted = state.docs.filter((d) => d.status === 'posted').length
  const drafts = state.docs.length - posted
  const warned = new Set(ledger.notices.map((n) => n.docId)).size
  return (
    <>
      <PageHeader
        title="Hujjatlar"
        sub="Har bir o'tkazilgan hujjat provodkalarni avtomatik yozadi"
        actions={NEW_BUTTONS[tab].map((t, i) => (
          <Button key={t} variant={i === 0 ? 'primary' : 'secondary'} onClick={() => go(`/yangi/${t}`)}>
            <IconPlus size={16} /> {DOC_TYPES[t].short}
          </Button>
        ))}
      />
      <div className="mb-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Jami hujjatlar" value={`${state.docs.length} ta`} icon={<IconFileText size={18} />} />
        <Kpi label="O'tkazilgan" value={`${posted} ta`} icon={<IconFileCheck size={18} />} tone="ok" />
        <Kpi label="Qoralama" value={`${drafts} ta`} icon={<IconFilePencil size={18} />} tone="warn" />
        <Kpi label="Ogohlantirishli" value={`${warned} ta`} icon={<IconAlertTriangle size={18} />} tone={warned ? 'bad' : 'neutral'} />
      </div>
      <Tabs<DocTab>
        value={tab}
        onChange={setTab}
        tabs={[
          ['all', 'Barchasi'],
          ['drafts', `Qoralamalar (${drafts})`],
          ['sale', 'Sotuv'],
          ['purchase', 'Xarid'],
          ['stock', 'Ombor'],
          ['asset', 'Asosiy vositalar'],
          ['payroll', 'Ish haqi'],
          ['ops', 'Operatsiyalar'],
        ]}
      />
      <DraftsBar />
      <DocTable types={TAB_TYPES[tab]} query={query} draftsOnly={tab === 'drafts'} title={tab === 'all' ? "Hujjatlar ro'yxati" : undefined} />
    </>
  )
}

/**
 * Bir nechta hujjatni birdaniga o'tkazadi. To'ldirilmagan maydoni bor hujjatlar o'tkazilmaydi
 * va ro'yxati qaytariladi, qolganlari o'tkaziladi.
 */
export function usePostDocs() {
  const { itemMap, setDocsStatus } = useStore()
  return (docs: Doc[]): Doc[] => {
    const bad = docs.filter((d) => validateDoc(d, itemMap).length > 0)
    const ok = docs.filter((d) => !bad.includes(d))
    if (ok.length) setDocsStatus(ok.map((d) => d.id), 'posted')
    if (!bad.length) toast(`${ok.length} ta hujjat o'tkazildi`)
    else
      toast(
        `${ok.length} ta o'tkazildi. ${bad.length} tasida to'ldirilmagan maydon bor: ${bad
          .slice(0, 3)
          .map((d) => d.number)
          .join(', ')}${bad.length > 3 ? '...' : ''}`,
        ok.length ? 'ok' : 'bad',
      )
    return bad
  }
}

/** Qoralamalar paneli: o'tkazilmagan hujjatlarni bitta tugma bilan o'tkazish. */
export function DraftsBar({ types, source }: { types?: DocType[]; source?: string }) {
  const { state, itemMap } = useStore()
  const post = usePostDocs()
  const [failed, setFailed] = useState<Doc[]>([])
  const drafts = state.docs.filter((d) => d.status === 'draft' && (!types || types.includes(d.type)) && (!source || d.source === source))
  if (drafts.length === 0 && failed.length === 0) return null
  const total = drafts.reduce((s, d) => s + docTotals(d, state.rates).total, 0)
  const invalid = drafts.filter((d) => validateDoc(d, itemMap).length > 0).length
  return (
    <div className="anim-modal mb-5 rounded-2xl border border-[var(--accent-bg)] bg-[var(--accent-bg)] px-5 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--panel)] text-[var(--accent)]" aria-hidden="true">
          <IconFilePencil size={18} />
        </span>
        <div className="min-w-0 flex-1 text-[13px]">
          <div className="text-[15px] font-semibold text-[var(--ink)]">{drafts.length} ta qoralama o'tkazilmagan</div>
          <div className="text-[var(--ink-2)]">
            Jami {fmtMoney(total)} so'm. Qoralamalar hisobotlarga kirmaydi.
            {invalid > 0 && ` ${invalid} tasida to'ldirilmagan maydon bor, ular o'tkazilmaydi.`}
          </div>
        </div>
        {drafts.length > 0 && (
          <Button variant="primary" onClick={() => setFailed(post(drafts))}>
            <IconChecks size={16} /> Hammasini o'tkazish ({drafts.length - invalid})
          </Button>
        )}
      </div>
      {failed.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/60 pt-3 text-[13px]">
          <span className="text-[var(--warn)]">Tuzatish kerak:</span>
          {failed.map((d) => (
            <a key={d.id} href={`#/hujjat/${d.id}`} className="rounded-lg bg-[var(--panel)] px-2 py-0.5 font-medium text-[var(--accent)] hover:underline">
              {d.number}
            </a>
          ))}
          <button type="button" onClick={() => setFailed([])} className="ml-auto cursor-pointer text-xs text-[var(--ink-3)] hover:text-[var(--ink)]">
            Yopish
          </button>
        </div>
      )}
    </div>
  )
}

export function DocTable({ types, query, title, draftsOnly }: { types: DocType[]; query?: string; title?: string; draftsOnly?: boolean }) {
  const { state, cpMap, ledger, setDocsStatus, deleteDocs } = useStore()
  const post = usePostDocs()
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const rates = state.rates
  const q = (query ?? '').trim().toLowerCase()
  const warned = new Set(ledger.notices.map((n) => n.docId))
  const docs = useMemo(
    () =>
      sortDocs(state.docs.filter((d) => types.includes(d.type) && (!draftsOnly || d.status === 'draft')))
        .reverse()
        .filter((d) => {
          if (!q) return true
          const cp = d.counterpartyId ? cpMap.get(d.counterpartyId)?.name ?? '' : ''
          return `${d.number} ${cp} ${d.comment ?? ''} ${DOC_TYPES[d.type].short} ${d.asset?.name ?? ''}`.toLowerCase().includes(q)
        }),
    [state.docs, types, q, cpMap, draftsOnly],
  )
  const picked = docs.filter((d) => selected.has(d.id))
  const allOn = docs.length > 0 && picked.length === docs.length
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const clear = () => setSelected(new Set())

  return (
    <Card title={title}>
      {picked.length > 0 && (
        <div className="anim-modal mx-3 mb-2 flex flex-wrap items-center gap-2 rounded-xl bg-[var(--side)] px-4 py-2.5 text-[13px] text-white">
          <span className="mr-auto font-medium">{picked.length} ta tanlandi</span>
          <Button
            variant="primary"
            className="min-h-8 py-1"
            disabled={!picked.some((d) => d.status === 'draft')}
            onClick={() => {
              post(picked.filter((d) => d.status === 'draft'))
              clear()
            }}
          >
            <IconChecks size={16} /> O'tkazish
          </Button>
          <Button
            className="min-h-8 py-1"
            disabled={!picked.some((d) => d.status === 'posted')}
            onClick={() => {
              const ids = picked.filter((d) => d.status === 'posted').map((d) => d.id)
              setDocsStatus(ids, 'draft')
              toast(`${ids.length} ta hujjat qoralamaga qaytarildi`)
              clear()
            }}
          >
            O'tkazishni bekor qilish
          </Button>
          <Button
            className="min-h-8 py-1 !text-[var(--bad)]"
            onClick={() => {
              if (!window.confirm(`${picked.length} ta hujjat o'chirilsinmi? Ularning provodkalari ham o'chadi. Buni qaytarib bo'lmaydi.`)) return
              deleteDocs(picked.map((d) => d.id))
              toast(`${picked.length} ta hujjat o'chirildi`)
              clear()
            }}
          >
            <IconTrash size={16} /> O'chirish
          </Button>
          <button type="button" onClick={clear} className="cursor-pointer px-2 text-white/70 hover:text-white">
            Bekor
          </button>
        </div>
      )}
      {docs.length === 0 ? (
        <Empty
          title={q ? 'Hech narsa topilmadi' : "Hali hujjat yo'q"}
          text={q ? `"${query}" bo'yicha mos hujjat topilmadi.` : "Yangi hujjat yarating. O'tkazilganda provodkalar avtomatik yoziladi."}
        />
      ) : (
        <TableWrap min={720}>
          <table className={table}>
            <thead>
              <tr>
                <th className={`${th} w-10`}>
                  <input type="checkbox" aria-label="Hammasini tanlash" checked={allOn} onChange={() => (allOn ? clear() : setSelected(new Set(docs.map((d) => d.id))))} />
                </th>
                <th className={th}>Hujjat №</th>
                <th className={th}>Kontragent / mazmuni</th>
                <th className={th}>Hujjat turi</th>
                <th className={th}>Sana</th>
                <th className={th}>Holati</th>
                <th className={`${th} text-right`}>Summa</th>
              </tr>
            </thead>
            <tbody>
              {docs.map((d) => (
                <tr key={d.id} onClick={() => go(`/hujjat/${d.id}`)} className={`${rowLink} ${selected.has(d.id) ? 'bg-[var(--accent-bg)]' : ''}`}>
                  <td className={td} onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" aria-label={`${d.number} ni tanlash`} checked={selected.has(d.id)} onChange={() => toggle(d.id)} />
                  </td>
                  <td className={`${td} font-medium`}>{d.number}</td>
                  <td className={td}>{docSubject(d, cpMap)}</td>
                  <td className={`${td} text-[var(--ink-2)]`}>{DOC_TYPES[d.type].short}</td>
                  <td className={td}>{fmtDate(d.date)}</td>
                  <td className={td}>
                    {d.status === 'posted' ? (
                      warned.has(d.id) ? <Pill tone="warn">Tekshiring</Pill> : <Pill tone="ok">O'tkazilgan</Pill>
                    ) : (
                      <Pill tone="accent">Qoralama</Pill>
                    )}
                  </td>
                  <td className={`${td} num font-medium`}>{fmtMoney(docTotals(d, rates).total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </Card>
  )
}

export function docSubject(d: Doc, cpMap: Map<string, { name: string }>): string {
  if (d.counterpartyId) return cpMap.get(d.counterpartyId)?.name ?? ''
  if (d.type === 'payroll' && d.period) return `Ish haqi: ${fmtPeriod(d.period)}`
  if (d.type === 'monthClose' && d.period) return `Yopilgan oy: ${fmtPeriod(d.period)}`
  if (d.asset) return d.asset.name
  return d.comment ?? ''
}

// ---------------- tahrirlash ----------------

const VAT_RATES = [0, 12]
const TAX_KINDS: TaxKind[] = ['QQS', 'JShDS', 'Ijtimoiy', 'Foyda']

export interface DocInit {
  corrAccount?: string
  taxKind?: TaxKind
  amount?: number
}

export function DocEditor({ id, newType, init }: { id?: string; newType?: DocType; init?: DocInit }) {
  const store = useStore()
  const { state, itemMap, cpMap, empMap } = store
  const original = id ? state.docs.find((d) => d.id === id) : undefined
  const [draft, setDraft] = useState<Doc | undefined>(() => original ?? (newType ? { ...store.newDoc(newType), ...init } : undefined))
  const [showErrors, setShowErrors] = useState(false)
  // Provodkalarni oldindan ko'rish butun daftarni qayta quradi: yozish paytida kechiktirib hisoblanadi.
  const deferred = useDeferredValue(draft)
  const preview = useMemo(
    () => (deferred ? previewDoc(deferred, state.docs, state.items, state.rates) : { entries: [], notices: [] }),
    [deferred, state.docs, state.items, state.rates],
  )

  if (!draft) {
    return <Empty title="Hujjat topilmadi" text="U o'chirilgan bo'lishi mumkin." action={<Button onClick={() => go('/')}>Bosh sahifaga</Button>} />
  }

  const meta = DOC_TYPES[draft.type]
  const isNew = !state.docs.some((d) => d.id === draft.id)
  const dirty = isNew || JSON.stringify(original) !== JSON.stringify(draft)
  const errors = validateDoc(draft, itemMap)
  const totals = docTotals(draft, state.rates)
  const set = (patch: Partial<Doc>) => setDraft({ ...draft, ...patch })
  const t = draft.type
  const money = isBankDoc(t) || t === 'cashIn' || t === 'cashOut'
  const corr = corrOf(draft)

  const save = (status: Doc['status']) => {
    if (status === 'posted' && errors.length) {
      setShowErrors(true)
      return
    }
    const next = { ...draft, status }
    store.saveDoc(next)
    setDraft(next)
    setShowErrors(false)
    if (isNew) go(`/hujjat/${next.id}`)
  }

  const remove = () => {
    if (!window.confirm(`${draft.number} o'chirilsinmi? Uning provodkalari ham o'chadi. Buni qaytarib bo'lmaydi.`)) return
    store.deleteDoc(draft.id)
    window.history.back()
  }

  const needsCp = t === 'sale' || t === 'purchase' || t === 'assetIn' || (money && hasCounterparty(corr))
  const cpLabel = t === 'purchase' || t === 'assetIn' || corr.startsWith('60') ? 'Yetkazib beruvchi' : t === 'sale' || corr.startsWith('40') ? 'Xaridor' : 'Kontragent'

  return (
    <>
      <div className="no-print mb-5 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => window.history.back()} className="grid h-9 w-9 cursor-pointer place-items-center rounded-xl text-[var(--ink-2)] hover:bg-[var(--hover)]" aria-label="Orqaga">
          <IconArrowLeft size={18} />
        </button>
        <div className="mr-auto min-w-0">
          <div className="truncate text-xl font-semibold tracking-tight">
            {meta.label} № {draft.number}
          </div>
          <div className="text-xs text-[var(--ink-3)]">
            {draft.status === 'posted' ? (dirty ? "O'tkazilgan · saqlanmagan o'zgarishlar bor" : "O'tkazilgan") : dirty ? 'Qoralama · saqlanmagan' : 'Qoralama · saqlangan'}
            {draft.source === 'bank-import' && ' · bank ko\'chirmasidan'}
          </div>
        </div>
        {!isNew && (
          <Button variant="danger" onClick={remove}>
            <IconTrash size={16} /> O'chirish
          </Button>
        )}
        <Button onClick={() => window.print()}>
          <IconPrinter size={16} /> Chop etish
        </Button>
        {draft.status === 'posted' && !dirty ? (
          <Button onClick={() => save('draft')}>
            <IconX size={16} /> O'tkazishni bekor qilish
          </Button>
        ) : (
          <>
            {draft.status === 'draft' && <Button onClick={() => save('draft')}>Saqlash</Button>}
            <Button variant="primary" onClick={() => save('posted')}>
              <IconCheck size={16} /> {draft.status === 'posted' ? "Saqlash va qayta o'tkazish" : "O'tkazish"}
            </Button>
          </>
        )}
      </div>

      {showErrors && errors.length > 0 && (
        <div role="alert" className="no-print mb-4 rounded-xl border border-[var(--bad-bg)] bg-[var(--bad-bg)] px-4 py-3 text-[13px] text-[var(--bad)]">
          <div className="mb-1 font-medium">Hujjatni o'tkazib bo'lmaydi:</div>
          <ul className="list-disc pl-5">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="no-print grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Raqam">
              <input value={draft.number} onChange={(e) => set({ number: e.target.value })} />
            </Field>
            {t === 'monthClose' || t === 'payroll' ? (
              <Field label={t === 'monthClose' ? 'Yopiladigan oy' : 'Hisoblash oyi'}>
                <input type="month" value={draft.period ?? ''} onChange={(e) => set({ period: e.target.value, date: t === 'payroll' ? draft.date : `${e.target.value}-01` })} />
              </Field>
            ) : (
              <Field label="Sana">
                <input type="date" value={draft.date} onChange={(e) => set({ date: e.target.value })} />
              </Field>
            )}
            {t === 'payroll' && (
              <Field label="Hujjat sanasi">
                <input type="date" value={draft.date} onChange={(e) => set({ date: e.target.value })} />
              </Field>
            )}

            {isBankDoc(t) && (
              <Field label="Bank hisobi">
                <select value={draft.bankId ?? ''} onChange={(e) => set({ bankId: e.target.value })}>
                  {state.banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}

            {money && (
              <Field label="Muqobil hisobvaraq" hint={accountHint(corr, t)}>
                <select value={corr} onChange={(e) => set({ corrAccount: e.target.value, taxKind: e.target.value === '6520' ? 'Ijtimoiy' : e.target.value === '6410' ? draft.taxKind ?? 'QQS' : undefined })}>
                  <AccountOptions exclude={[t === 'cashIn' || t === 'cashOut' ? '5010' : '5110']} />
                </select>
              </Field>
            )}

            {money && corr === '6410' && (
              <Field label="Soliq turi">
                <select value={draft.taxKind ?? ''} onChange={(e) => set({ taxKind: (e.target.value || undefined) as TaxKind | undefined })}>
                  <option value="">Tanlang</option>
                  {TAX_KINDS.filter((k) => k !== 'Ijtimoiy').map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </Field>
            )}

            {needsCp && (
              <Field label={cpLabel}>
                <select value={draft.counterpartyId ?? ''} onChange={(e) => set({ counterpartyId: e.target.value || undefined })}>
                  <option value="">Tanlang</option>
                  {state.counterparties.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · STIR {c.inn}
                    </option>
                  ))}
                </select>
              </Field>
            )}

            {money && (
              <Field label="Summa, so'm">
                <MoneyInput value={draft.amount ?? 0} onChange={(amount) => set({ amount })} />
              </Field>
            )}

            {t === 'assetIn' && draft.asset && <AssetFields draft={draft} set={set} />}

            <Field label={money ? "To'lov maqsadi" : 'Izoh'} className="sm:col-span-2">
              <input value={draft.comment ?? ''} onChange={(e) => set({ comment: e.target.value })} placeholder={money ? "Shartnoma 17 bo'yicha to'lov" : 'Ichki izoh'} />
            </Field>
          </div>

          {(t === 'sale' || t === 'purchase' || t === 'writeOff' || t === 'stockIn') && <LinesEditor draft={draft} set={set} />}
          {t === 'manual' && <ManualEditor draft={draft} set={set} />}
          {t === 'payroll' && <PayrollEditor draft={draft} set={set} />}
          {t === 'monthClose' && (
            <div className="mt-4 rounded-xl bg-[var(--accent-bg)] px-4 py-3 text-[13px] text-[var(--accent)]">
              Oyni yopish: asosiy vositalar amortizatsiyasi hisoblanadi, xarid QQSi sotuv QQSi hisobidan yopiladi, daromad va xarajat hisobvaraqlari 9910 "Yakuniy moliyaviy natija"ga o'tkaziladi.
            </div>
          )}

          {t !== 'monthClose' && (
            <div className="mt-4 flex flex-col items-end gap-1 border-t border-[var(--line)] pt-3 text-[13px]">
              {totals.vat > 0 && (
                <div className="text-[var(--ink-2)]">
                  QQS: <span className="num">{fmtMoney(totals.vat)}</span>
                </div>
              )}
              {t === 'payroll' && (
                <div className="text-[var(--ink-2)]">
                  Ijtimoiy soliq ({state.rates.social}%): <span className="num">{fmtMoney(totals.total - totals.net)}</span>
                </div>
              )}
              <div className="text-lg font-semibold">
                Jami: <span className="num">{fmtMoney(totals.total)}</span> so'm
              </div>
            </div>
          )}
        </Card>

        <PostingPanel
          preview={preview}
          errors={errors}
          describe={(e) => {
            const cp = e.debitCp ?? e.creditCp
            const parts = [e.text]
            if (e.qty) parts.push(fmtQty(e.qty))
            if (cp) parts.push(cpMap.get(cp)?.name ?? '')
            if (e.employeeId) parts.push(empMap.get(e.employeeId)?.name ?? '')
            if (e.itemId && !e.text.includes(itemMap.get(e.itemId)?.name ?? '#')) parts.push(itemMap.get(e.itemId)?.name ?? '')
            return parts.filter(Boolean).join(' · ')
          }}
        />
      </div>

      {t === 'sale' && <InvoicePrint doc={draft} />}
    </>
  )
}

function accountHint(corr: string, t: DocType): string | undefined {
  if (corr === '6710') return "Xodimlarga ish haqi to'lovi"
  if (corr === '6410' || corr === '6520') return "Budjetga soliq to'lovi"
  if (corr === '4010') return t === 'bankIn' || t === 'cashIn' ? "Xaridordan to'lov" : undefined
  if (corr === '6010') return t === 'bankOut' || t === 'cashOut' ? "Yetkazib beruvchiga to'lov" : undefined
  return accountName(corr)
}

function AssetFields({ draft, set }: { draft: Doc; set: (p: Partial<Doc>) => void }) {
  const a = draft.asset!
  const upd = (p: Partial<typeof a>) => set({ asset: { ...a, ...p } })
  return (
    <>
      <Field label="Asosiy vosita nomi">
        <input value={a.name} onChange={(e) => upd({ name: e.target.value })} placeholder="Yuk avtomobili Damas" />
      </Field>
      <Field
        label="AV turi (BHMS 21 schyoti)"
        hint={(() => {
          const dep = depreciationAccount(a.account ?? '0190')
          return dep ? `Eskirish: ${dep} · ${accountName(dep)}` : 'Yer eskirmaydi, amortizatsiya hisoblanmaydi'
        })()}
      >
        <select value={a.account ?? '0190'} onChange={(e) => upd({ account: e.target.value })}>
          {ASSET_ACCOUNTS.map((x) => (
            <option key={x.code} value={x.code}>
              {x.code} · {x.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Boshlang'ich qiymati (QQSsiz)">
        <MoneyInput value={a.cost} onChange={(cost) => upd({ cost })} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="QQS">
          <select value={a.vatRate} onChange={(e) => upd({ vatRate: Number(e.target.value) })}>
            {VAT_RATES.map((r) => (
              <option key={r} value={r}>
                {r}%
              </option>
            ))}
          </select>
        </Field>
        <Field label="Xizmat muddati, oy">
          <input type="number" min={1} value={a.lifeMonths} onChange={(e) => upd({ lifeMonths: Math.max(0, Math.round(Number(e.target.value))) })} />
        </Field>
      </div>
      {a.cost > 0 && a.lifeMonths > 0 && (
        <p className="text-xs text-[var(--ink-3)] sm:col-span-2">
          Oylik amortizatsiya: {fmtMoney(Math.round(a.cost / a.lifeMonths))} so'm, keyingi oydan boshlab "Oyni yopish"da hisoblanadi.
        </p>
      )}
    </>
  )
}

const cellX = 'border-t border-[var(--line)] px-1 py-1.5'

function LinesEditor({ draft, set }: { draft: Doc; set: (p: Partial<Doc>) => void }) {
  const { state, itemMap, ledger } = useStore()
  const lines = draft.lines ?? []
  const stockOnly = draft.type === 'writeOff' || draft.type === 'stockIn'
  const showVat = draft.type === 'sale' || draft.type === 'purchase'
  const options = stockOnly ? state.items.filter((i) => i.kind === 'goods') : state.items
  const update = (i: number, patch: Partial<DocLine>) => set({ lines: lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) })
  const priceFor = (id: string) => {
    if (draft.type === 'stockIn') {
      const s = ledger.stock.get(id)
      return s && s.qty > 0 ? Math.round(s.value / s.qty) : itemMap.get(id)?.price ?? 0
    }
    return itemMap.get(id)?.price ?? 0
  }
  const addLine = () => {
    const first = options[0]
    set({ lines: [...lines, { itemId: first?.id ?? '', qty: 1, price: first ? priceFor(first.id) : 0, vatRate: showVat ? first?.vatRate ?? 12 : 0 }] })
  }

  return (
    <div className="mt-5 overflow-x-auto">
      <table className="w-full min-w-[620px] text-[13px]">
        <thead>
          <tr>
            <th className={th}>Tovar / xizmat</th>
            <th className={`${th} w-24 text-right`}>Soni</th>
            {draft.type !== 'writeOff' && <th className={`${th} w-36 text-right`}>{draft.type === 'stockIn' ? 'Baho' : 'Narxi'}</th>}
            {showVat && <th className={`${th} w-20`}>QQS</th>}
            {draft.type !== 'writeOff' && <th className={`${th} w-32 text-right`}>Summa</th>}
            {draft.type === 'writeOff' && <th className={`${th} w-40 text-right`}>Omborda</th>}
            <th className={`${th} w-10`} />
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <td className={`${cellX} pl-0`}>
                <select
                  aria-label={`${i + 1}-qator tovari`}
                  value={l.itemId}
                  onChange={(e) => {
                    const it = itemMap.get(e.target.value)
                    update(i, { itemId: e.target.value, price: priceFor(e.target.value), vatRate: showVat ? it?.vatRate ?? l.vatRate : 0 })
                  }}
                >
                  {options.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name}
                    </option>
                  ))}
                </select>
              </td>
              <td className={cellX}>
                <input aria-label={`${i + 1}-qator soni`} type="number" min={0} step="any" value={l.qty} onChange={(e) => update(i, { qty: Number(e.target.value) })} />
              </td>
              {draft.type !== 'writeOff' && (
                <td className={cellX}>
                  <MoneyInput ariaLabel={`${i + 1}-qator narxi`} value={l.price} onChange={(price) => update(i, { price })} />
                </td>
              )}
              {showVat && (
                <td className={cellX}>
                  <select aria-label={`${i + 1}-qator QQS`} value={l.vatRate} onChange={(e) => update(i, { vatRate: Number(e.target.value) })}>
                    {VAT_RATES.map((r) => (
                      <option key={r} value={r}>
                        {r}%
                      </option>
                    ))}
                  </select>
                </td>
              )}
              {draft.type !== 'writeOff' && <td className={`${cellX} num`}>{fmtMoney(lineNet(l))}</td>}
              {draft.type === 'writeOff' && (
                <td className={`${cellX} num text-[var(--ink-2)]`}>
                  {fmtQty(ledger.stock.get(l.itemId)?.qty ?? 0)} {itemMap.get(l.itemId)?.unit}
                </td>
              )}
              <td className={`${cellX} text-right`}>
                <button type="button" aria-label="Qatorni o'chirish" onClick={() => set({ lines: lines.filter((_, j) => j !== i) })} className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[var(--ink-3)] hover:bg-[var(--bad-bg)] hover:text-[var(--bad)]">
                  <IconX size={15} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Button variant="ghost" className="no-print mt-2 text-[var(--primary)]" onClick={addLine}>
        <IconPlus size={16} /> Qator qo'shish
      </Button>
    </div>
  )
}

function PayrollEditor({ draft, set }: { draft: Doc; set: (p: Partial<Doc>) => void }) {
  const { state, empMap } = useStore()
  const lines = draft.payroll ?? []
  const { pit, social } = state.rates
  const update = (i: number, gross: number) => set({ payroll: lines.map((l, j) => (j === i ? { ...l, gross } : l)) })
  const free = state.employees.filter((e) => !lines.some((l) => l.employeeId === e.id))
  return (
    <div className="mt-5 overflow-x-auto">
      <table className="w-full min-w-[640px] text-[13px]">
        <thead>
          <tr>
            <th className={th}>Xodim</th>
            <th className={`${th} w-40 text-right`}>Hisoblangan</th>
            <th className={`${th} text-right`}>JShDS {pit}%</th>
            <th className={`${th} text-right`}>Qo'lga</th>
            <th className={`${th} text-right`}>Ijtimoiy {social}%</th>
            <th className={`${th} w-10`} />
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => {
            const p = Math.round((l.gross * pit) / 100)
            const e = empMap.get(l.employeeId)
            return (
              <tr key={l.employeeId}>
                <td className={`${cellX} pl-3`}>
                  <div className="font-medium">{e?.name ?? 'Noma\'lum xodim'}</div>
                  <div className="text-xs text-[var(--ink-3)]">{e?.position}</div>
                </td>
                <td className={cellX}>
                  <MoneyInput ariaLabel={`${e?.name ?? "Noma'lum xodim"} ish haqi`} value={l.gross} onChange={(g) => update(i, g)} />
                </td>
                <td className={`${cellX} num`}>{fmtMoney(p)}</td>
                <td className={`${cellX} num font-medium`}>{fmtMoney(l.gross - p)}</td>
                <td className={`${cellX} num`}>{fmtMoney(Math.round((l.gross * social) / 100))}</td>
                <td className={`${cellX} text-right`}>
                  <button type="button" aria-label="Qatorni o'chirish" onClick={() => set({ payroll: lines.filter((_, j) => j !== i) })} className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[var(--ink-3)] hover:bg-[var(--bad-bg)] hover:text-[var(--bad)]">
                    <IconX size={15} />
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {free.length > 0 && (
        <div className="mt-2 flex items-center gap-2">
          <select aria-label="Xodim qo'shish" className="max-w-xs" value="" onChange={(e) => {
            const emp = empMap.get(e.target.value)
            if (emp) set({ payroll: [...lines, { employeeId: emp.id, gross: emp.salary }] })
          }}>
            <option value="">+ Xodim qo'shish</option>
            {free.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  )
}

function ManualEditor({ draft, set }: { draft: Doc; set: (p: Partial<Doc>) => void }) {
  const { state } = useStore()
  const lines = draft.manual ?? []
  const update = (i: number, patch: Partial<ManualLine>) => set({ manual: lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) })
  const accSelect = (value: string, onChange: (v: string) => void, label: string) => (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Tanlang</option>
      <AccountOptions />
    </select>
  )

  return (
    <div className="mt-5 overflow-x-auto">
      <table className="w-full min-w-[640px] text-[13px]">
        <thead>
          <tr>
            <th className={th}>Дт</th>
            <th className={th}>Кт</th>
            <th className={th}>Kontragent</th>
            <th className={`${th} w-36 text-right`}>Summa</th>
            <th className={`${th} w-10`} />
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <td className={`${cellX} pl-0`}>{accSelect(l.debit, (debit) => update(i, { debit }), `${i + 1}-qator debet`)}</td>
              <td className={cellX}>{accSelect(l.credit, (credit) => update(i, { credit }), `${i + 1}-qator kredit`)}</td>
              <td className={cellX}>
                <select
                  aria-label={`${i + 1}-qator kontragent`}
                  value={l.counterpartyId ?? ''}
                  disabled={!hasCounterparty(l.debit) && !hasCounterparty(l.credit)}
                  onChange={(e) => update(i, { counterpartyId: e.target.value || undefined })}
                >
                  <option value="">—</option>
                  {state.counterparties.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </td>
              <td className={cellX}>
                <MoneyInput ariaLabel={`${i + 1}-qator summa`} value={l.amount} onChange={(amount) => update(i, { amount })} />
              </td>
              <td className={`${cellX} text-right`}>
                <button type="button" aria-label="Qatorni o'chirish" onClick={() => set({ manual: lines.filter((_, j) => j !== i) })} className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[var(--ink-3)] hover:bg-[var(--bad-bg)] hover:text-[var(--bad)]">
                  <IconX size={15} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Button variant="ghost" className="no-print mt-2 text-[var(--primary)]" onClick={() => set({ manual: [...lines, { debit: '', credit: '', amount: 0 }] })}>
        <IconPlus size={16} /> Provodka qo'shish
      </Button>
    </div>
  )
}

function PostingPanel({ preview, errors, describe }: { preview: ReturnType<typeof previewDoc>; errors: string[]; describe: (e: ReturnType<typeof previewDoc>['entries'][number]) => string }) {
  const total = preview.entries.reduce((s, e) => s + e.amount, 0)
  return (
    <Card className="self-start p-5 xl:sticky xl:top-20">
      <div className="mb-1 flex items-center gap-2 text-[15px] font-semibold">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-[var(--accent-bg)] text-[var(--accent)]" aria-hidden="true">
          <IconArrowsExchange size={16} />
        </span>
        Provodkalar
      </div>
      <p className="mb-3 text-xs text-[var(--ink-3)]">Dastur hujjatdan o'zi tuzadi. "O'tkazish" bosilganda daftarga yoziladi.</p>
      {preview.entries.length === 0 ? (
        <p className="py-4 text-center text-xs text-[var(--ink-3)]">Hujjatni to'ldiring, provodkalar shu yerda paydo bo'ladi.</p>
      ) : (
        <div className="space-y-2">
          {preview.entries.map((e, i) => (
            <div key={i} className="rounded-xl border border-[var(--line)] bg-[var(--head)] px-3 py-2 text-xs">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold" title={`${accountName(e.debit)} / ${accountName(e.credit)}`}>
                  Дт {e.debit} · Кт {e.credit}
                </span>
                <span className="num font-semibold">{fmtMoney(e.amount)}</span>
              </div>
              <div className="mt-0.5 text-[var(--ink-3)]">{describe(e)}</div>
            </div>
          ))}
          <div className="flex items-center justify-between border-t border-[var(--line)] pt-2 text-xs">
            <span className="flex items-center gap-1 font-medium text-[var(--ok)]">
              <IconCircleCheck size={15} /> Дт = Кт
            </span>
            <span className="num font-semibold">{fmtMoney(total)}</span>
          </div>
        </div>
      )}
      {preview.notices.map((n) => (
        <div key={n.message} className="mt-3 flex gap-2 rounded-xl bg-[var(--warn-bg)] px-3 py-2 text-xs text-[var(--warn)]">
          <IconAlertTriangle size={15} className="mt-px shrink-0" /> {n.message}
        </div>
      ))}
      {errors.length > 0 && <p className="mt-3 text-xs text-[var(--ink-3)]">To'ldirilmagan maydonlar: {errors.length}</p>}
    </Card>
  )
}

/** Chop etish uchun hisob-faktura shakli (faqat print rejimida ko'rinadi). */
function InvoicePrint({ doc }: { doc: Doc }) {
  const { state, cpMap, itemMap } = useStore()
  const cp = doc.counterpartyId ? cpMap.get(doc.counterpartyId) : undefined
  const totals = docTotals(doc)
  const cell = 'border border-black px-2 py-1'
  return (
    <div className="hidden text-[12px] text-black print:block">
      <h1 className="mb-1 text-center text-lg font-semibold">HISOB-FAKTURA № {doc.number}</h1>
      <p className="mb-4 text-center">{fmtDate(doc.date)}</p>
      <div className="mb-4 grid grid-cols-2 gap-6">
        <div>
          <div className="font-semibold">Yetkazib beruvchi</div>
          <div>{state.company.name}</div>
          <div>STIR: {state.company.inn}</div>
          <div>{state.company.vatPayer ? 'QQS to\'lovchi' : 'QQS to\'lovchi emas'}</div>
        </div>
        <div>
          <div className="font-semibold">Xaridor</div>
          <div>{cp?.name}</div>
          <div>STIR: {cp?.inn}</div>
        </div>
      </div>
      <table className="w-full border-collapse">
        <thead>
          <tr>
            {['№', 'Tovar (xizmat) nomi', "O'lch. birl.", 'Soni', 'Narxi', 'Summa (QQSsiz)', 'QQS %', 'QQS summasi', 'Jami'].map((h) => (
              <th key={h} className={cell}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {(doc.lines ?? []).map((l, i) => {
            const it = itemMap.get(l.itemId)
            return (
              <tr key={i}>
                <td className={cell}>{i + 1}</td>
                <td className={cell}>{it?.name}</td>
                <td className={cell}>{it?.unit}</td>
                <td className={`${cell} num`}>{fmtQty(l.qty)}</td>
                <td className={`${cell} num`}>{fmtMoney(l.price)}</td>
                <td className={`${cell} num`}>{fmtMoney(lineNet(l))}</td>
                <td className={`${cell} num`}>{l.vatRate}</td>
                <td className={`${cell} num`}>{fmtMoney(lineVat(l))}</td>
                <td className={`${cell} num`}>{fmtMoney(lineNet(l) + lineVat(l))}</td>
              </tr>
            )
          })}
          <tr className="font-semibold">
            <td className={cell} colSpan={5}>
              Jami
            </td>
            <td className={`${cell} num`}>{fmtMoney(totals.net)}</td>
            <td className={cell} />
            <td className={`${cell} num`}>{fmtMoney(totals.vat)}</td>
            <td className={`${cell} num`}>{fmtMoney(totals.total)}</td>
          </tr>
        </tbody>
      </table>
      <div className="mt-10 grid grid-cols-2 gap-6">
        <div>Rahbar: ____________________</div>
        <div>Bosh buxgalter: ____________________</div>
      </div>
    </div>
  )
}
