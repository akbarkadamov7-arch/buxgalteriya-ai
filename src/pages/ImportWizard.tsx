import { useMemo, useState } from 'react'
import readXlsxFile, { readSheetNames } from 'read-excel-file'
import { IconAlertTriangle, IconArrowLeft, IconArrowRight, IconCircleCheck, IconDeviceFloppy, IconFileSpreadsheet, IconUpload, IconWand } from '@tabler/icons-react'
import { parseBankFile, propose, type BankRow, type Proposal } from '../core/bankImport'
import { DOC_TYPES, fmtMoney, type Doc } from '../core/engine'
import { ROLES, ROLE_LABEL, autoMap, cellText, colName, convertRows, detectHeaderRow, parseDelimited, sheetInfo, type Mapping, type Role, type Sheet } from '../core/tableImport'
import { uid, useStore } from '../store'
import { AccountOptions, Button, Card, Field, Pill, fmtDate, table, td, th, toast } from '../ui'

/** Matnli faylni UTF-8 sifatida o'qiydi, bo'lmasa windows-1251 (1C va eski bank eksportlari). */
async function readText(file: File): Promise<string> {
  const buf = await file.arrayBuffer()
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf)
  } catch {
    return new TextDecoder('windows-1251').decode(buf)
  }
}

type Step = 'pick' | 'map' | 'review'

/** Ko'chirma sarlavhasidan hisob egasining nomini topadi ("Наименование счёта ...", "Hisob nomi ..."). */
function statementOwner(info: string[]): string | undefined {
  for (const l of info) {
    const m = l.match(/(?:наименование сч[её]та|наименование клиента|клиент|hisob nomi|mijoz)[:\s]+(.+?)(?:\s{2}·|$)/i)
    if (m) return m[1].trim()
  }
  return undefined
}

/** Firma nomlarini tashkiliy shakl va tirnoqlarsiz solishtiradi: "OOO KOMILOV 111" = "\"Komilov 111\" MChJ". */
function sameFirm(a: string, b: string): boolean {
  const key = (s: string) =>
    s
      .toLowerCase()
      .replace(/["'«»“”]/g, ' ')
      .replace(/\b(ooo|ооо|mchj|мчж|чп|xk|аж|aj|оао|зао|ao|ип|yatt)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  const ka = key(a)
  const kb = key(b)
  return !!ka && !!kb && (ka.includes(kb) || kb.includes(ka))
}

interface Loaded {
  file: File
  sheets: string[]
  sheet: string
  data: Sheet
}

const ROLE_TONE: Record<Role, string> = {
  date: 'bg-[#dbeafe] text-[#1e40af]',
  docNo: 'bg-[#e0e7ff] text-[#3730a3]',
  name: 'bg-[#ede9fe] text-[#5b21b6]',
  inn: 'bg-[#fae8ff] text-[#86198f]',
  inflow: 'bg-[#dcfce7] text-[#166534]',
  outflow: 'bg-[#fee2e2] text-[#991b1b]',
  amount: 'bg-[#fef3c7] text-[#92400e]',
  purpose: 'bg-[#e2e8f0] text-[#334155]',
}

export function ImportWizard() {
  const store = useStore()
  const { state } = store
  const [step, setStep] = useState<Step>('pick')
  const [bankId, setBankId] = useState(state.banks[0]?.id ?? '')
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [header, setHeader] = useState(-1)
  const [map, setMap] = useState<Mapping>({})
  const [auto, setAuto] = useState<Mapping>({})
  const [direct, setDirect] = useState<BankRow[] | null>(null) // 1C txt: ustun tanlash kerak emas
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)

  const applySheet = (data: Sheet) => {
    const h = detectHeaderRow(data)
    const m = h >= 0 ? autoMap(data[h]) : {}
    setHeader(h)
    setMap(m)
    setAuto(m)
  }

  const open = async (file: File | undefined) => {
    if (!file) return
    setError('')
    setBusy(true)
    try {
      const name = file.name.toLowerCase()
      if (name.endsWith('.xls')) {
        setError("Eski .xls formati qo'llab-quvvatlanmaydi. Faylni Excel'da ochib, \"Saqlash\" → .xlsx qilib saqlang.")
        return
      }
      if (name.endsWith('.xlsx')) {
        const sheets = (await readSheetNames(file)) as string[]
        const data = (await readXlsxFile(file, { sheet: sheets[0] })) as unknown as Sheet
        setLoaded({ file, sheets, sheet: sheets[0], data })
        setDirect(null)
        applySheet(data)
        setStep('map')
        return
      }
      const text = await readText(file)
      if (text.includes('1CClientBankExchange') || text.includes('СекцияДокумент')) {
        const r = parseBankFile(text, state.company.inn)
        if (!r.rows.length) {
          setError(r.errors[0] ?? "Faylda to'lov topilmadi")
          return
        }
        setLoaded({ file, sheets: [], sheet: '', data: [] })
        setDirect(r.rows)
        setStep('review')
        return
      }
      const data = parseDelimited(text)
      setLoaded({ file, sheets: [], sheet: '', data })
      setDirect(null)
      applySheet(data)
      setStep('map')
    } catch {
      setError("Faylni o'qib bo'lmadi. U Excel (.xlsx), CSV yoki 1C ko'chirmasi ekanini tekshiring.")
    } finally {
      setBusy(false)
    }
  }

  const changeSheet = async (sheet: string) => {
    if (!loaded) return
    const data = (await readXlsxFile(loaded.file, { sheet })) as unknown as Sheet
    setLoaded({ ...loaded, sheet, data })
    applySheet(data)
  }

  const converted = useMemo(() => (loaded && header >= 0 && !direct ? convertRows(loaded.data, header, map) : null), [loaded, header, map, direct])
  const rows: BankRow[] = direct ?? converted?.rows ?? []
  const mapError =
    map.date === undefined ? 'Sana ustunini belgilang' : map.inflow === undefined && map.outflow === undefined && map.amount === undefined ? 'Summa ustunini belgilang (kirim/chiqim yoki bitta summa)' : ''

  const reset = () => {
    setStep('pick')
    setLoaded(null)
    setDirect(null)
    setError('')
  }

  return (
    <Card title="Bank ko'chirmasini yuklash">
      <div className="px-5 pb-5">
        <Steps step={step} />

        {step === 'pick' && (
          <>
            <Field label="Qaysi bank hisobiga" className="mb-4 w-72">
              <select value={bankId} onChange={(e) => setBankId(e.target.value)}>
                {state.banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
            <label
              onDragOver={(e) => (e.preventDefault(), setDragging(true))}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragging(false)
                open(e.dataTransfer.files?.[0])
              }}
              className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors duration-150 ${
                dragging ? 'border-[var(--primary)] bg-[var(--accent-bg)]' : 'border-[var(--line-strong)] hover:border-[var(--primary)] hover:bg-[var(--head)]'
              }`}
            >
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-[var(--accent-bg)] text-[var(--accent)]" aria-hidden="true">
                {busy ? <IconFileSpreadsheet size={24} className="animate-pulse" /> : <IconUpload size={24} />}
              </span>
              <span className="text-[15px] font-medium">{busy ? "Fayl o'qilmoqda..." : 'Faylni shu yerga tashlang yoki tanlang'}</span>
              <span className="text-[13px] text-[var(--ink-3)]">Excel (.xlsx), CSV yoki 1C ko'chirmasi (.txt). Ustunlar avtomatik aniqlanadi.</span>
              <input type="file" accept=".xlsx,.xls,.csv,.txt,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => (open(e.target.files?.[0]), (e.target.value = ''))} />
            </label>
            {error && (
              <p role="alert" className="mt-3 flex gap-2 rounded-xl bg-[var(--bad-bg)] px-3 py-2 text-[13px] text-[var(--bad)]">
                <IconAlertTriangle size={16} className="mt-0.5 shrink-0" /> {error}
              </p>
            )}
          </>
        )}

        {step === 'map' && loaded && (
          <MapStep
            loaded={loaded}
            header={header}
            setHeader={(h) => {
              setHeader(h)
              const m = h >= 0 ? autoMap(loaded.data[h]) : {}
              setMap(m)
              setAuto(m)
            }}
            map={map}
            auto={auto}
            setMap={setMap}
            onSheet={changeSheet}
            converted={converted}
            mapError={mapError}
            onBack={reset}
            onNext={() => setStep('review')}
          />
        )}

        {step === 'review' && loaded && (
          <ReviewStep
            fileName={loaded.file.name}
            info={direct ? [] : sheetInfo(loaded.data, header)}
            rows={rows}
            fileTotals={converted?.fileTotals}
            bankId={bankId}
            onBack={() => (direct ? reset() : setStep('map'))}
            onDone={reset}
          />
        )}
      </div>
    </Card>
  )
}

function Steps({ step }: { step: Step }) {
  const items: [Step, string][] = [
    ['pick', 'Fayl'],
    ['map', 'Ustunlar'],
    ['review', "Ko'rish va saqlash"],
  ]
  const idx = items.findIndex(([s]) => s === step)
  return (
    <ol className="mb-5 flex flex-wrap items-center gap-2 text-[13px]" aria-label="Import bosqichlari">
      {items.map(([s, label], i) => (
        <li key={s} className="flex items-center gap-2">
          <span
            className={`grid h-6 w-6 place-items-center rounded-full text-xs font-semibold transition-colors duration-200 ${
              i < idx ? 'bg-[var(--ok)] text-white' : i === idx ? 'bg-[var(--primary)] text-white' : 'bg-[var(--hover)] text-[var(--ink-3)]'
            }`}
            aria-current={i === idx ? 'step' : undefined}
          >
            {i < idx ? '✓' : i + 1}
          </span>
          <span className={i === idx ? 'font-medium' : 'text-[var(--ink-3)]'}>{label}</span>
          {i < items.length - 1 && <span className="mx-1 h-px w-8 bg-[var(--line-strong)]" aria-hidden="true" />}
        </li>
      ))}
    </ol>
  )
}

function MapStep({
  loaded,
  header,
  setHeader,
  map,
  auto,
  setMap,
  onSheet,
  converted,
  mapError,
  onBack,
  onNext,
}: {
  loaded: Loaded
  header: number
  setHeader: (h: number) => void
  map: Mapping
  auto: Mapping
  setMap: (m: Mapping) => void
  onSheet: (s: string) => void
  converted: ReturnType<typeof convertRows> | null
  mapError: string
  onBack: () => void
  onNext: () => void
}) {
  const data = loaded.data
  const width = Math.max(0, ...data.map((r) => r.length))
  const headerRow = header >= 0 ? data[header] ?? [] : []
  const sample = (col: number) => {
    for (let i = header + 1; i < data.length; i++) {
      const t = cellText(data[i]?.[col])
      if (t && t !== '0') return t // summa ustunlarida birinchi nol bo'lmagan qiymat ko'rsatiladi
    }
    return ''
  }
  const roleOf = new Map<number, Role>()
  for (const r of ROLES) if (map[r] !== undefined) roleOf.set(map[r]!, r)
  const usedRows = new Set(converted?.rows.map((r) => r.sourceRow))
  const skippedRows = new Set(converted?.skipped.map((r) => r.sourceRow))
  const sumIn = converted?.rows.filter((r) => r.direction === 'in').reduce((s, r) => s + r.amount, 0) ?? 0
  const sumOut = converted?.rows.filter((r) => r.direction === 'out').reduce((s, r) => s + r.amount, 0) ?? 0
  const totals = converted?.fileTotals
  const matches = totals && totals.inflow === sumIn && totals.outflow === sumOut

  const setRole = (role: Role, col: number | undefined) => {
    const next: Mapping = { ...map }
    // Bitta ustun ikkita rolda bo'lmasin.
    for (const r of ROLES) if (next[r] === col) delete next[r]
    if (col === undefined) delete next[role]
    else next[role] = col
    setMap(next)
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="mr-auto min-w-0">
          <div className="flex items-center gap-2 text-[15px] font-semibold">
            <IconFileSpreadsheet size={18} className="text-[var(--ok)]" /> {loaded.file.name}
          </div>
          <div className="text-xs text-[var(--ink-3)]">
            {data.length} ta qator · {width} ta ustun
          </div>
        </div>
        {loaded.sheets.length > 1 && (
          <Field label="Varaq" className="w-48">
            <select value={loaded.sheet} onChange={(e) => onSheet(e.target.value)}>
              {loaded.sheets.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Sarlavha qatori" className="w-72">
          <select value={header} onChange={(e) => setHeader(Number(e.target.value))}>
            <option value={-1}>Tanlang</option>
            {data.slice(0, 60).map((r, i) => (
              <option key={i} value={i}>
                {i + 1}-qator: {r.map(cellText).filter(Boolean).join(' | ').slice(0, 60) || "(bo'sh)"}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="mb-2 flex items-center gap-2 text-[13px] font-medium">
        <IconWand size={16} className="text-[var(--primary)]" /> Ustunlar avtomatik belgilandi. Kerak bo'lsa o'zgartiring:
      </div>
      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {ROLES.map((role) => {
          const v = map[role]
          return (
            <div key={role} className="rounded-xl border border-[var(--line)] bg-[var(--head)] p-3">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className={`rounded-md px-1.5 py-0.5 text-xs font-medium ${ROLE_TONE[role]}`}>{ROLE_LABEL[role]}</span>
                {v !== undefined && v === auto[role] && <Pill tone="ok">Avto</Pill>}
                {v !== auto[role] && <Pill tone="accent">Qo'lda</Pill>}
              </div>
              <select aria-label={`${ROLE_LABEL[role]} ustuni`} value={v ?? ''} onChange={(e) => setRole(role, e.target.value === '' ? undefined : Number(e.target.value))}>
                <option value="">— ishlatilmaydi —</option>
                {Array.from({ length: width }, (_, c) => (
                  <option key={c} value={c}>
                    {colName(c)}: {cellText(headerRow[c]) || '(sarlavhasiz)'}
                  </option>
                ))}
              </select>
              {v !== undefined && <div className="mt-1 truncate text-xs text-[var(--ink-3)]">Misol: {sample(v) || '—'}</div>}
            </div>
          )
        })}
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-3 text-[13px]">
        <span className="font-semibold">Faylning to'liq ko'rinishi</span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-[var(--accent-bg)] ring-1 ring-[var(--primary)]" /> sarlavha
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-[var(--ok-bg)]" /> import qilinadi
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-[var(--warn-bg)]" /> jami qatori (tekshirish uchun)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-[var(--hover)]" /> o'tkazib yuboriladi
        </span>
      </div>
      <div className="max-h-[460px] overflow-auto rounded-xl border border-[var(--line)]">
        <table className="w-full border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-[var(--panel)]">
            <tr>
              <th className="border-b border-[var(--line)] bg-[var(--head)] px-2 py-1.5 text-[var(--ink-3)]">#</th>
              {Array.from({ length: width }, (_, c) => {
                const role = roleOf.get(c)
                return (
                  <th key={c} className="border-b border-l border-[var(--line)] bg-[var(--head)] px-2 py-1.5 text-left font-medium whitespace-nowrap">
                    <div className="text-[var(--ink-3)]">{colName(c)}</div>
                    {role && <span className={`mt-0.5 inline-block rounded px-1.5 py-0.5 text-[11px] ${ROLE_TONE[role]}`}>{ROLE_LABEL[role]}</span>}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {data.map((r, i) => {
              const tone =
                i === header
                  ? 'bg-[var(--accent-bg)] font-medium'
                  : usedRows.has(i)
                    ? 'bg-[var(--ok-bg)]'
                    : totals?.sourceRow === i
                      ? 'bg-[var(--warn-bg)] font-medium'
                      : skippedRows.has(i) || i < header
                        ? 'bg-[var(--hover)] text-[var(--ink-3)]'
                        : ''
              return (
                <tr key={i} className={tone}>
                  <td className="border-t border-[var(--line)] px-2 py-1 text-right text-[var(--ink-3)]">{i + 1}</td>
                  {Array.from({ length: width }, (_, c) => (
                    <td key={c} className={`max-w-64 truncate border-t border-l border-[var(--line)] px-2 py-1 ${typeof r[c] === 'number' ? 'num' : ''}`} title={cellText(r[c])}>
                      {cellText(r[c])}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 text-[13px]">
        {mapError ? (
          <span role="alert" className="flex items-center gap-1.5 text-[var(--bad)]">
            <IconAlertTriangle size={16} /> {mapError}
          </span>
        ) : (
          <>
            <span>
              <b>{converted?.rows.length ?? 0}</b> ta operatsiya · kirim <b className="text-[var(--ok)]">{fmtMoney(sumIn)}</b> · chiqim <b className="text-[var(--bad)]">{fmtMoney(sumOut)}</b>
            </span>
            {totals && (matches ? <Pill tone="ok">Fayldagi "Итого" bilan mos</Pill> : <Pill tone="warn">Fayldagi jami bilan farq bor: ustunlarni tekshiring</Pill>)}
          </>
        )}
        <div className="ml-auto flex gap-2">
          <Button variant="ghost" onClick={onBack}>
            <IconArrowLeft size={16} /> Boshqa fayl
          </Button>
          <Button variant="primary" disabled={!!mapError || !converted?.rows.length} onClick={onNext}>
            Davom etish <IconArrowRight size={16} />
          </Button>
        </div>
      </div>
    </>
  )
}

function ReviewStep({
  fileName,
  info,
  rows,
  fileTotals,
  bankId,
  onBack,
  onDone,
}: {
  fileName: string
  info: string[]
  rows: BankRow[]
  fileTotals?: { inflow: number; outflow: number }
  bankId: string
  onBack: () => void
  onDone: () => void
}) {
  const store = useStore()
  const { state, bankMap } = store
  const [proposals, setProposals] = useState<Proposal[]>(() => propose(rows, state.rules, state.counterparties, state.docs, uid))
  const [skip, setSkip] = useState<Set<number>>(() => new Set(proposals.flatMap((p, i) => (p.duplicate ? [i] : []))))
  const [post, setPost] = useState(false)

  const chosen = proposals.filter((_, i) => !skip.has(i))
  const sumIn = chosen.filter((p) => p.row.direction === 'in').reduce((s, p) => s + p.row.amount, 0)
  const sumOut = chosen.filter((p) => p.row.direction === 'out').reduce((s, p) => s + p.row.amount, 0)
  const newCps = new Set(chosen.filter((p) => p.newCounterparty).map((p) => p.counterparty?.inn)).size
  const totalsOk = fileTotals && fileTotals.inflow === sumIn && fileTotals.outflow === sumOut
  const owner = statementOwner(info)
  const wrongFirm = owner && !sameFirm(owner, state.company.name)

  const toggle = (i: number) =>
    setSkip((s) => {
      const n = new Set(s)
      if (n.has(i)) n.delete(i)
      else n.add(i)
      return n
    })

  const save = () => {
    const usedCp = new Set(chosen.map((p) => p.counterparty?.id))
    const cps = proposals.filter((p) => p.newCounterparty && p.counterparty && usedCp.has(p.counterparty.id)).map((p) => p.counterparty!)
    const uniqueCps = [...new Map(cps.map((c) => [c.id, c])).values()]
    const counts: Record<string, number> = {}
    const docs: Doc[] = chosen.map((p) => {
      const type = p.row.direction === 'in' ? 'bankIn' : 'bankOut'
      counts[type] =
        (counts[type] ?? state.docs.filter((d) => d.type === type).reduce((m, d) => Math.max(m, Number(d.number.match(/(\d+)\s*$/)?.[1] ?? 0)), 0)) + 1
      return {
        id: uid(),
        seq: 0,
        type,
        number: `${DOC_TYPES[type].prefix}-${String(counts[type]).padStart(4, '0')}`,
        date: p.row.date,
        status: post ? 'posted' : 'draft',
        bankId,
        counterpartyId: p.counterparty?.id,
        corrAccount: p.account,
        taxKind: p.account === '6520' ? 'Ijtimoiy' : p.account === '6410' ? p.taxKind ?? 'QQS' : undefined,
        amount: p.row.amount,
        comment: p.row.purpose,
        source: 'bank-import',
      }
    })
    store.saveDocs(docs, uniqueCps, { id: uid(), at: new Date().toISOString(), file: fileName, rows: proposals.length, created: docs.length, skipped: proposals.length - docs.length })
    toast(`${docs.length} ta hujjat saqlandi${uniqueCps.length ? `, ${uniqueCps.length} ta yangi kontragent` : ''}`)
    onDone()
  }

  return (
    <>
      <div className="mb-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0 rounded-xl bg-[var(--head)] px-4 py-3 text-[13px]">
          <div className="font-semibold">{fileName}</div>
          <div className="text-[var(--ink-2)]">Bank hisobi: {bankMap.get(bankId)?.name ?? '—'}</div>
          {info.slice(0, 6).map((l) => (
            <div key={l} className="truncate text-xs text-[var(--ink-3)]">
              {l}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-3 text-[13px]">
          <div className="rounded-xl border border-[var(--line)] px-4 py-3">
            <div className="text-[var(--ink-3)]">Tanlangan</div>
            <div className="text-lg font-semibold">
              {chosen.length} / {proposals.length}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--line)] px-4 py-3">
            <div className="text-[var(--ink-3)]">Kirim</div>
            <div className="num text-lg font-semibold text-[var(--ok)]">{fmtMoney(sumIn)}</div>
          </div>
          <div className="rounded-xl border border-[var(--line)] px-4 py-3">
            <div className="text-[var(--ink-3)]">Chiqim</div>
            <div className="num text-lg font-semibold text-[var(--bad)]">{fmtMoney(sumOut)}</div>
          </div>
        </div>
      </div>

      {wrongFirm && (
        <div role="alert" className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--warn-bg)] bg-[var(--warn-bg)] px-4 py-3 text-[13px] text-[var(--warn)]">
          <IconAlertTriangle size={18} className="shrink-0" />
          <span>
            Ko'chirma <b>{owner}</b> hisobiga tegishli, hozir tanlangan firma esa <b>{state.company.name}</b>. Boshqa firmaga yuklamayotganingizni tekshiring.
          </span>
          <a href="#/firmalar" className="ml-auto font-medium underline">
            Firmalar
          </a>
        </div>
      )}

      {fileTotals && chosen.length === proposals.length && (
        <p className={`mb-3 flex items-center gap-1.5 text-[13px] ${totalsOk ? 'text-[var(--ok)]' : 'text-[var(--warn)]'}`}>
          {totalsOk ? <IconCircleCheck size={16} /> : <IconAlertTriangle size={16} />}
          {totalsOk
            ? 'Jami summa fayldagi "Итого" qatori bilan tiyinigacha mos.'
            : `Fayldagi jami: kirim ${fmtMoney(fileTotals.inflow)}, chiqim ${fmtMoney(fileTotals.outflow)}. Ustunlarni tekshiring.`}
        </p>
      )}

      <div className="-mx-3 overflow-x-auto px-3">
        <table className={`${table} min-w-[980px]`}>
          <thead>
            <tr>
              <th className={`${th} w-10`}>
                <input type="checkbox" aria-label="Hammasini tanlash" checked={skip.size === 0} onChange={(e) => setSkip(e.target.checked ? new Set() : new Set(proposals.map((_, i) => i)))} />
              </th>
              <th className={th}>Sana</th>
              <th className={th}>Kontragent</th>
              <th className={th}>To'lov maqsadi</th>
              <th className={`${th} w-72`}>Hisobvaraq (Дт/Кт)</th>
              <th className={`${th} text-right`}>Summa</th>
            </tr>
          </thead>
          <tbody>
            {proposals.map((p, i) => (
              <tr key={i} className={`transition-opacity duration-150 ${skip.has(i) ? 'opacity-45' : ''}`}>
                <td className={td}>
                  <input type="checkbox" aria-label={`${i + 1}-qatorni saqlash`} checked={!skip.has(i)} onChange={() => toggle(i)} />
                </td>
                <td className={`${td} whitespace-nowrap`}>{fmtDate(p.row.date)}</td>
                <td className={`${td} max-w-56`}>
                  <div className="truncate" title={p.counterparty?.name ?? p.row.name}>
                    {p.counterparty?.name ?? p.row.name}
                  </div>
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {p.row.inn && <span className="text-xs text-[var(--ink-3)]">STIR {p.row.inn}</span>}
                    {p.newCounterparty && <Pill tone="violet">Yangi</Pill>}
                    {p.duplicate && <Pill tone="warn">Avval yuklangan</Pill>}
                  </div>
                </td>
                <td className={`${td} max-w-80`}>
                  <div className="line-clamp-2" title={p.row.purpose}>
                    {p.row.purpose}
                  </div>
                  {p.rule && <div className="text-xs text-[var(--ok)]">Qoida: "{p.rule.keyword}"</div>}
                </td>
                <td className={td}>
                  <select aria-label={`${i + 1}-qator hisobvarag'i`} value={p.account} onChange={(e) => setProposals((ps) => ps.map((x, j) => (j === i ? { ...x, account: e.target.value } : x)))}>
                    <AccountOptions exclude={['5110']} />
                  </select>
                </td>
                <td className={`${td} num font-medium ${p.row.direction === 'out' ? 'text-[var(--bad)]' : 'text-[var(--ok)]'}`}>
                  {p.row.direction === 'out' ? '−' : '+'}
                  {fmtMoney(p.row.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[var(--line)] pt-4">
        <label className="flex items-center gap-2 text-[13px]">
          <input type="checkbox" checked={post} onChange={(e) => setPost(e.target.checked)} />
          Darhol o'tkazish (aks holda qoralama bo'lib saqlanadi)
        </label>
        {newCps > 0 && <span className="text-[13px] text-[var(--ink-3)]">{newCps} ta yangi kontragent qo'shiladi</span>}
        <div className="ml-auto flex gap-2">
          <Button variant="ghost" onClick={onBack}>
            <IconArrowLeft size={16} /> Orqaga
          </Button>
          <Button variant="primary" disabled={chosen.length === 0} onClick={save}>
            <IconDeviceFloppy size={16} /> {chosen.length} ta hujjatni saqlash
          </Button>
        </div>
      </div>
    </>
  )
}
