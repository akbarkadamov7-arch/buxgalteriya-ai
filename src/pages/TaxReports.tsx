import { useMemo, useState } from 'react'
import writeXlsxFile from 'write-excel-file'
import { IconAlertTriangle, IconCircleCheck, IconExternalLink, IconFileSpreadsheet, IconInfoCircle, IconPrinter, IconSend } from '@tabler/icons-react'
import { fmtMoney } from '../core/engine'
import { balanceForm, cumulativePeriod, monthPeriod, payrollForm, plForm, vatForm, type FormId, type Period, type TaxForm } from '../core/taxReports'
import { useStore } from '../store'
import { Button, Card, PageHeader, Pill, toast } from '../ui'

const SOLIQ_URL = 'https://my.soliq.uz'

const FORMS: { id: FormId; code: string; title: string; kind: 'cumulative' | 'month' }[] = [
  { id: 'balance', code: '1-shakl', title: 'Buxgalteriya balansi', kind: 'cumulative' },
  { id: 'pl', code: '2-shakl', title: "Moliyaviy natijalar to'g'risida hisobot", kind: 'cumulative' },
  { id: 'vat', code: 'QQS', title: "Qo'shilgan qiymat solig'i hisob-kitobi", kind: 'month' },
  { id: 'payroll', code: 'JShDS', title: 'JShDS va ijtimoiy soliq hisob-kitobi', kind: 'month' },
]

const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr']

const money = (v: number | null, count?: boolean) => (v === null ? '' : count ? String(v) : v < 0 ? `(${fmtMoney(-v)})` : fmtMoney(v))
const dmy = (iso: string) => iso.split('-').reverse().join('.')

export function TaxReportsPage() {
  const { state, ledger, markSubmitted } = useStore()
  const now = new Date()
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const [formId, setFormId] = useState<FormId>('balance')
  const [year, setYear] = useState(now.getFullYear())
  const [quarter, setQuarter] = useState(Math.ceil((now.getMonth() + 1) / 3))
  const [mYear, setMYear] = useState(prev.getFullYear())
  const [month, setMonth] = useState(prev.getMonth() + 1)
  const [showSource, setShowSource] = useState(false)

  const meta = FORMS.find((f) => f.id === formId)!
  const period: Period = useMemo(
    () => (meta.kind === 'month' ? monthPeriod(mYear, month) : cumulativePeriod(year, quarter)),
    [meta.kind, mYear, month, year, quarter],
  )
  const key = `${formId}:${period.from}:${period.to}`
  const submittedAt = state.submissions?.[key]

  const form: TaxForm = useMemo(() => {
    if (formId === 'balance') return balanceForm(ledger.entries, period)
    if (formId === 'pl') return plForm(ledger.entries, period)
    if (formId === 'vat') return vatForm(state.docs, period)
    return payrollForm(state.docs, state.employees, state.rates, period)
  }, [formId, period, ledger.entries, state.docs, state.employees, state.rates])

  const allOk = form.checks.every((c) => c.ok)
  const years = [now.getFullYear() - 2, now.getFullYear() - 1, now.getFullYear()]

  const downloadExcel = async () => {
    const c = state.company
    const n = form.columns.length
    const title = (value: string, extra: object = {}) => ({ value, span: n + 2, ...extra })
    const head = { fontWeight: 'bold', backgroundColor: '#E8F0FE', wrap: true }
    const data: unknown[][] = [
      [title(`${form.code}. ${form.title}`, { fontWeight: 'bold', fontSize: 14, align: 'center' })],
      [title(`Davr: ${period.label} (${dmy(period.from)} – ${dmy(period.to)})`, { align: 'center' })],
      [title(`Tashkilot: ${c.name}`)],
      [title(`STIR: ${c.inn}${c.address ? ` · ${c.address}` : ''}`)],
      [title("O'lchov birligi: so'm")],
      [],
      [{ value: "Ko'rsatkichlar nomi", ...head }, { value: 'Satr kodi', ...head, align: 'center' }, ...form.columns.map((h) => ({ value: h, ...head, align: 'center' }))],
      ...form.rows.map((r) =>
        r.section
          ? [{ value: r.label, fontWeight: 'bold', span: n + 2, backgroundColor: '#F1F5F9' }]
          : [
              { value: r.label, fontWeight: r.bold ? 'bold' : undefined, wrap: true },
              { value: r.code, align: 'center' },
              ...r.values.map((v) =>
                v === null
                  ? { value: null }
                  : r.count
                    ? { value: v, type: Number }
                    : { value: v / 100, type: Number, format: '#,##0.00', fontWeight: r.bold ? 'bold' : undefined },
              ),
            ],
      ),
    ]
    if (form.appendix && form.appendix.rows.length) {
      const a = form.appendix
      data.push([], [{ value: a.title, fontWeight: 'bold', span: n + 2 }])
      data.push(a.columns.map((h) => ({ value: h, ...head })))
      for (const r of a.rows) data.push(r.map((v, i) => (a.money[i] ? { value: (v as number) / 100, type: Number, format: '#,##0.00' } : { value: String(v) })))
    }
    data.push([], [title(`Rahbar: ${c.director || '____________________'}`)], [title(`Bosh buxgalter: ${c.accountant || '____________________'}`)])
    data.push([title('Buxgalter.AI tomonidan tayyorlandi. my.soliq.uz da topshirishdan oldin tekshiring.', { color: '#64748B' })])
    const columns = [{ width: 62 }, { width: 10 }, ...form.columns.map(() => ({ width: 22 })), { width: 16 }, { width: 16 }]
    try {
      // write-excel-file tiplari har bir katak turini qat'iy talab qiladi; ma'lumot yuqorida to'g'ri tuzilgan.
      await writeXlsxFile(data as never, { columns, fileName: `${form.code}_${c.inn}_${period.from}_${period.to}.xlsx` })
      toast('Excel fayl tayyorlandi')
    } catch {
      toast("Faylni yaratib bo'lmadi", 'bad')
    }
  }

  return (
    <>
      <PageHeader
        title="Soliq hisobotlari"
        sub="my.soliq.uz shakllari bo'yicha avtomatik to'ldiriladi"
        actions={
          <>
            <Pill>my.soliq.uz: avtomatik yuborish ulanmagan</Pill>
            <a
              href={SOLIQ_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 py-2 text-[13px] font-medium text-white hover:bg-[var(--primary-hover)]"
            >
              <IconExternalLink size={16} /> my.soliq.uz ni ochish
            </a>
          </>
        }
      />

      <div className="no-print anim-stagger mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {FORMS.map((f) => {
          const active = f.id === formId
          const anySubmitted = Object.keys(state.submissions ?? {}).some((k) => k.startsWith(`${f.id}:`))
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFormId(f.id)}
              aria-pressed={active}
              className={`lift cursor-pointer rounded-2xl border bg-[var(--panel)] p-4 text-left ${active ? 'border-[var(--primary)] ring-2 ring-[var(--accent-bg)]' : 'border-[var(--line)]'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md bg-[var(--accent-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--accent)]">{f.code}</span>
                {anySubmitted && <Pill tone="ok">Topshirilgan bor</Pill>}
              </div>
              <div className="mt-2 text-[14px] leading-snug font-semibold">{f.title}</div>
              <div className="mt-1 text-xs text-[var(--ink-3)]">{f.kind === 'month' ? 'Har oy' : "Chorak va yil (yil boshidan o'suvchi)"}</div>
            </button>
          )
        })}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        {/* Rasmiy blank ko'rinishidagi shakl */}
        <Card className="p-0">
          <div className="no-print flex flex-wrap items-center gap-3 border-b border-[var(--line)] px-5 py-3">
            {meta.kind === 'cumulative' ? (
              <>
                <select aria-label="Yil" className="w-28" value={year} onChange={(e) => setYear(+e.target.value)}>
                  {years.map((y) => (
                    <option key={y}>{y}</option>
                  ))}
                </select>
                <select aria-label="Davr" className="w-44" value={quarter} onChange={(e) => setQuarter(+e.target.value)}>
                  {[1, 2, 3, 4].map((q) => (
                    <option key={q} value={q}>
                      {q}-chorak
                    </option>
                  ))}
                  <option value={0}>Yillik</option>
                </select>
              </>
            ) : (
              <>
                <select aria-label="Yil" className="w-28" value={mYear} onChange={(e) => setMYear(+e.target.value)}>
                  {years.map((y) => (
                    <option key={y}>{y}</option>
                  ))}
                </select>
                <select aria-label="Oy" className="w-40" value={month} onChange={(e) => setMonth(+e.target.value)}>
                  {MONTHS.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </select>
              </>
            )}
            <label className="ml-auto flex items-center gap-2 text-[13px]">
              <input type="checkbox" checked={showSource} onChange={(e) => setShowSource(e.target.checked)} /> Schyotlarni ko'rsatish
            </label>
          </div>

          <div className="px-6 py-6 print:p-0" key={key}>
            <div className="anim-modal">
              <div className="mb-5 grid gap-1 text-[13px] sm:grid-cols-2">
                <div>
                  <span className="text-[var(--ink-3)]">Tashkilot: </span>
                  <b>{state.company.name}</b>
                </div>
                <div className="sm:text-right">
                  <span className="text-[var(--ink-3)]">STIR: </span>
                  <b>{state.company.inn}</b>
                </div>
                <div>
                  <span className="text-[var(--ink-3)]">Davr: </span>
                  <b>{period.label}</b> ({dmy(period.from)} – {dmy(period.to)})
                </div>
                <div className="text-[var(--ink-3)] sm:text-right">O'lchov birligi: so'm</div>
              </div>
              <h2 className="mb-1 text-center text-lg font-semibold">{form.title}</h2>
              <p className="mb-4 text-center text-xs text-[var(--ink-3)]">{form.code}</p>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] border-collapse text-[13px]">
                  <thead>
                    <tr className="bg-[var(--accent-bg)] text-[var(--ink)]">
                      <th className="border border-[var(--line-strong)] px-3 py-2 text-left font-semibold">Ko'rsatkichlar nomi</th>
                      <th className="w-20 border border-[var(--line-strong)] px-2 py-2 text-center font-semibold">Satr kodi</th>
                      {form.columns.map((c) => (
                        <th key={c} className="w-44 border border-[var(--line-strong)] px-3 py-2 text-center font-semibold">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {form.rows.map((r, i) =>
                      r.section ? (
                        <tr key={i} className="bg-[var(--head)]">
                          <td colSpan={2 + form.columns.length} className="border border-[var(--line-strong)] px-3 py-1.5 font-semibold">
                            {r.label}
                          </td>
                        </tr>
                      ) : (
                        <tr key={i} className={r.bold ? 'font-semibold' : ''}>
                          <td className="border border-[var(--line-strong)] px-3 py-1.5">
                            {r.label}
                            {showSource && r.source && <div className="text-[11px] font-normal text-[var(--ink-3)]">{r.source}</div>}
                          </td>
                          <td className="border border-[var(--line-strong)] px-2 py-1.5 text-center font-mono text-xs">{r.code}</td>
                          {r.values.map((v, j) => (
                            <td key={j} className={`num border border-[var(--line-strong)] px-3 py-1.5 ${v !== null && v < 0 ? 'text-[var(--bad)]' : ''}`}>
                              {money(v, r.count)}
                            </td>
                          ))}
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
              </div>

              {form.appendix && (
                <div className="mt-6 overflow-x-auto">
                  <div className="mb-2 font-semibold">{form.appendix.title}</div>
                  {form.appendix.rows.length === 0 ? (
                    <p className="text-[13px] text-[var(--ink-3)]">Bu davrda o'tkazilgan ish haqi hujjati yo'q.</p>
                  ) : (
                    <table className="w-full min-w-[560px] border-collapse text-[13px]">
                      <thead>
                        <tr className="bg-[var(--accent-bg)]">
                          {form.appendix.columns.map((c) => (
                            <th key={c} className="border border-[var(--line-strong)] px-3 py-2 text-left font-semibold">
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {form.appendix.rows.map((r, i) => (
                          <tr key={i}>
                            {r.map((v, j) => (
                              <td key={j} className={`border border-[var(--line-strong)] px-3 py-1.5 ${form.appendix!.money[j] ? 'num' : ''}`}>
                                {form.appendix!.money[j] ? fmtMoney(v as number) : v}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              <div className="mt-8 grid gap-6 text-[13px] sm:grid-cols-2">
                <div>
                  Rahbar: <span className="inline-block min-w-40 border-b border-[var(--ink)]">{state.company.director}</span>
                </div>
                <div>
                  Bosh buxgalter: <span className="inline-block min-w-40 border-b border-[var(--ink)]">{state.company.accountant}</span>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* O'ng panel: tekshiruv, fayl, topshirish */}
        <div className="no-print space-y-4 xl:sticky xl:top-4 xl:self-start">
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[15px] font-semibold">Holati</span>
              {submittedAt ? (
                <Pill tone="ok">Topshirildi {new Date(submittedAt).toLocaleDateString('ru-RU')}</Pill>
              ) : allOk ? (
                <Pill tone="accent">Topshirishga tayyor</Pill>
              ) : (
                <Pill tone="warn">Tekshiring</Pill>
              )}
            </div>
            {form.checks.length > 0 && (
              <ul className="mb-4 space-y-1.5 text-[13px]">
                {form.checks.map((c) => (
                  <li key={c.label} className={`flex items-start gap-1.5 ${c.ok ? 'text-[var(--ok)]' : 'text-[var(--bad)]'}`}>
                    {c.ok ? <IconCircleCheck size={16} className="mt-0.5 shrink-0" /> : <IconAlertTriangle size={16} className="mt-0.5 shrink-0" />}
                    {c.label}
                  </li>
                ))}
              </ul>
            )}
            <div className="grid gap-2">
              <Button variant="primary" onClick={downloadExcel}>
                <IconFileSpreadsheet size={16} /> Excel faylni yuklab olish
              </Button>
              <Button onClick={() => window.print()}>
                <IconPrinter size={16} /> Chop etish / PDF
              </Button>
              <a
                href={SOLIQ_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] px-3.5 py-2 text-[13px] font-medium hover:bg-[var(--hover)]"
              >
                <IconSend size={16} /> my.soliq.uz da topshirish
              </a>
              <Button
                variant={submittedAt ? 'ghost' : 'secondary'}
                onClick={() => {
                  markSubmitted(key, !submittedAt)
                  toast(submittedAt ? 'Belgi olib tashlandi' : `${form.code} (${period.label}) topshirildi deb belgilandi`)
                }}
              >
                {submittedAt ? 'Belgini olib tashlash' : 'Topshirildi deb belgilash'}
              </Button>
            </div>
          </Card>

          <Card className="p-5 text-[13px]">
            <div className="mb-2 flex items-center gap-2 font-semibold">
              <IconInfoCircle size={17} className="text-[var(--accent)]" /> Qanday topshiriladi
            </div>
            <ol className="list-decimal space-y-1.5 pl-5 text-[var(--ink-2)]">
              <li>Shaklni ko'rib chiqing, "Schyotlarni ko'rsatish" bilan manbani tekshiring.</li>
              <li>Excel faylni yuklab oling yoki chop eting.</li>
              <li>my.soliq.uz da shu shaklni oching va satr kodlari bo'yicha qiymatlarni kiriting.</li>
              <li>ERI kaliti bilan imzolab yuboring.</li>
              <li>Bu yerda "Topshirildi deb belgilash"ni bosing.</li>
            </ol>
            <p className="mt-3 text-xs text-[var(--ink-3)]">
              Dastur soliq tizimiga o'zi yubormaydi: buning uchun rasmiy API va ERI kerak. Satr kodlari amaldagi shakllar asosida, topshirishdan oldin buxgalter tekshirsin.
            </p>
          </Card>
        </div>
      </div>
    </>
  )
}
