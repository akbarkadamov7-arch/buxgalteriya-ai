import { Fragment, useCallback, useMemo, useState } from 'react'
import { IconArrowDownLeft, IconArrowUpRight, IconBuildingBank, IconCash, IconFileImport, IconFileSpreadsheet, IconPlus, IconPrinter, IconScale } from '@tabler/icons-react'
import { accountName } from '../core/accounts'
import { accountCard, balance, cashFlow, corrOf, DOC_TYPES, fmtMoney, isBankDoc, lastMonths, sortDocs, type Entry } from '../core/engine'
import { today, useStore } from '../store'
import { DraftsBar } from './Documents'
import { Button, Card, CountUp, Empty, Field, FlowChart, Kpi, PageHeader, Pill, TableWrap, Tabs, fmtDate, go, monthRange, monthShort, rowLink, table, td, th } from '../ui'

const MONEY = ['bankIn', 'bankOut', 'cashIn', 'cashOut'] as const

type BankTab = 'ops' | 'turnover'

export function BankPage() {
  const { state, ledger } = useStore()
  const [tab, setTab] = useState<BankTab>('ops')
  const e = ledger.entries
  const firstBank = state.banks[0]?.id
  // Bank hisobi ko'rsatilmagan provodkalar (masalan, qo'lda kiritilgan qoldiq) asosiy hisobga yoziladi.
  const bankOf = useCallback((x: Entry) => x.bankId ?? firstBank, [firstBank])

  return (
    <>
      <PageHeader
        title="Kassa va Bank"
        sub="Bank hisoblari, kassa, to'lovlar va bank oborotkasi"
        actions={
          <>
            <Button onClick={() => go('/avtomatlashtirish')}>
              <IconFileImport size={16} /> Ko'chirmani yuklash
            </Button>
            <Button onClick={() => go('/yangi/cashIn')}>PKO</Button>
            <Button onClick={() => go('/yangi/cashOut')}>RKO</Button>
            <Button onClick={() => go('/yangi/bankIn')}>Bankka kirim</Button>
            <Button variant="primary" onClick={() => go('/yangi/bankOut')}>
              <IconPlus size={16} /> Yangi to'lov
            </Button>
          </>
        }
      />

      <div className="anim-stagger mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {state.banks.map((b) => (
          <Kpi
            key={b.id}
            label={b.name}
            value={<CountUp value={balance(e, '5110', undefined, (x) => bankOf(x) === b.id)} format={fmtMoney} />}
            icon={<IconBuildingBank size={18} />}
            foot={b.number || 'Hisob raqami kiritilmagan'}
          />
        ))}
        <Kpi label="Asosiy kassa (naqd)" value={<CountUp value={balance(e, '5010')} format={fmtMoney} />} icon={<IconCash size={18} />} tone="bad" foot="5010 hisobvarag'i" />
        <Card className="p-4">
          <div className="text-[13px] text-[var(--ink-2)]">Bank integratsiyasi</div>
          <div className="mt-1.5">
            <Pill>Ulanmagan</Pill>
          </div>
          <p className="mt-2 text-xs text-[var(--ink-3)]">Hozircha bank ko'chirmasi fayl orqali yuklanadi (1C yoki CSV).</p>
        </Card>
      </div>

      <DraftsBar types={['bankIn', 'bankOut', 'cashIn', 'cashOut']} />

      <Tabs<BankTab>
        value={tab}
        onChange={setTab}
        tabs={[
          ['ops', 'Operatsiyalar'],
          ['turnover', 'Bank oborotkasi'],
        ]}
      />
      {tab === 'ops' ? <Operations /> : <Turnover bankOf={bankOf} />}
    </>
  )
}

function Operations() {
  const { state, ledger, cpMap, bankMap } = useStore()
  const flow = cashFlow(ledger.entries, lastMonths(12)).map((r) => ({ ...r, label: monthShort(r.period) }))
  const docs = sortDocs(state.docs.filter((d) => (MONEY as readonly string[]).includes(d.type))).reverse()
  return (
    <>
      <Card title="Pul oqimlari (kirim va chiqim), 12 oy" className="mb-5">
        <div className="px-5 pb-4">
          <FlowChart data={flow} />
        </div>
      </Card>

      <Card title="Bank va kassa operatsiyalari">
        {docs.length === 0 ? (
          <Empty title="Hali to'lov yo'q" text="To'lov yarating yoki bank ko'chirmasini yuklang." />
        ) : (
          <TableWrap min={820}>
            <table className={table}>
              <thead>
                <tr>
                  <th className={th}>Sana</th>
                  <th className={th}>Kontragent / maqsad</th>
                  <th className={th}>Hisob</th>
                  <th className={th}>Muqobil</th>
                  <th className={th}>Holati</th>
                  <th className={`${th} text-right`}>Summa</th>
                </tr>
              </thead>
              <tbody>
                {docs.map((d) => {
                  const outgoing = d.type === 'bankOut' || d.type === 'cashOut'
                  return (
                    <tr key={d.id} className={rowLink} onClick={() => go(`/hujjat/${d.id}`)}>
                      <td className={td}>{fmtDate(d.date)}</td>
                      <td className={`${td} max-w-72`}>
                        <div className="truncate font-medium">{d.counterpartyId ? cpMap.get(d.counterpartyId)?.name : DOC_TYPES[d.type].short}</div>
                        {d.comment && <div className="truncate text-xs text-[var(--ink-3)]">{d.comment}</div>}
                      </td>
                      <td className={td}>{isBankDoc(d.type) ? bankMap.get(d.bankId ?? '')?.name ?? '—' : 'Kassa'}</td>
                      <td className={`${td} text-[var(--ink-2)]`} title={accountName(corrOf(d))}>
                        {corrOf(d)}
                      </td>
                      <td className={td}>
                        {d.status === 'posted' ? <Pill tone="ok">Tasdiqlandi</Pill> : <Pill tone={d.source === 'bank-import' ? 'violet' : 'accent'}>{d.source === 'bank-import' ? 'Avtomatik' : 'Qoralama'}</Pill>}
                      </td>
                      <td className={`${td} num font-medium ${outgoing ? 'text-[var(--bad)]' : ''}`}>
                        {outgoing ? '−' : ''}
                        {fmtMoney(d.amount ?? 0)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Card>
    </>
  )
}

/** Bank oborotkasi: tanlangan bank hisobi yoki kassa bo'yicha davr ko'chirmasi, kunlar kesimida. */
function Turnover({ bankOf }: { bankOf: (e: Entry) => string | undefined }) {
  const { state, ledger, cpMap } = useStore()
  const [source, setSource] = useState<string>(state.banks[0]?.id ?? 'cash')
  const [range, setRange] = useState<[string, string]>(() => [today(-89), monthRange()[1]])
  const isCash = source === 'cash'
  const code = isCash ? '5010' : '5110'
  const sourceName = isCash ? 'Asosiy kassa' : state.banks.find((b) => b.id === source)?.name ?? ''
  const docNo = useMemo(() => new Map(state.docs.map((d) => [d.id, d.number])), [state.docs])

  const card = useMemo(
    () => accountCard(ledger.entries, code, range[0], range[1], isCash ? undefined : (e) => bankOf(e) === source),
    [ledger.entries, code, range, isCash, source, bankOf],
  )
  const inflow = card.rows.reduce((s, r) => s + r.d, 0)
  const outflow = card.rows.reduce((s, r) => s + r.k, 0)
  const closing = card.opening + inflow - outflow

  // Kunlar bo'yicha guruhlash.
  const days = useMemo(() => {
    const m = new Map<string, typeof card.rows>()
    for (const r of card.rows) {
      const list = m.get(r.entry.date) ?? []
      list.push(r)
      m.set(r.entry.date, list)
    }
    return [...m]
  }, [card])

  const cpName = (e: Entry) => cpMap.get(e.debitCp ?? e.creditCp ?? '')?.name ?? ''

  const exportCsv = () => {
    const q = (s: string) => `"${s.replace(/"/g, '""')}"`
    const num = (t: number) => (t / 100).toFixed(2).replace('.', ',')
    const lines = [
      [`Bank oborotkasi: ${sourceName}`, `${fmtDate(range[0])} - ${fmtDate(range[1])}`].map(q).join(';'),
      ['Sana', 'Hujjat', 'Kontragent', 'Mazmuni', 'Muqobil schyot', 'Kirim', 'Chiqim', 'Qoldiq'].map(q).join(';'),
      [q("Boshlang'ich qoldiq"), '', '', '', '', '', '', num(card.opening)].join(';'),
      ...card.rows.map((r) =>
        [fmtDate(r.entry.date), docNo.get(r.entry.docId) ?? '', cpName(r.entry), r.entry.text, r.corr].map(q).concat([num(r.d), num(r.k), num(r.bal)]).join(';'),
      ),
      [q('Jami aylanma'), '', '', '', '', num(inflow), num(outflow), num(closing)].join(';'),
    ]
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `oborotka-${sourceName.replace(/[^\p{L}\d]+/gu, '-')}-${range[0]}_${range[1]}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <>
      <Card className="no-print mb-4 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Hisob" className="w-64">
            <select value={source} onChange={(e) => setSource(e.target.value)}>
              {state.banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
              <option value="cash">Asosiy kassa (naqd)</option>
            </select>
          </Field>
          <Field label="Davr boshi" className="w-40">
            <input type="date" value={range[0]} onChange={(e) => setRange([e.target.value, range[1]])} />
          </Field>
          <Field label="Davr oxiri" className="w-40">
            <input type="date" value={range[1]} onChange={(e) => setRange([range[0], e.target.value])} />
          </Field>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button onClick={exportCsv}>
              <IconFileSpreadsheet size={16} /> Excel (CSV)
            </Button>
            <Button onClick={() => window.print()}>
              <IconPrinter size={16} /> Chop etish
            </Button>
            <Button variant="primary" onClick={() => go(isCash ? '/yangi/cashIn' : '/yangi/bankIn')}>
              <IconPlus size={16} /> Operatsiya qo'shish
            </Button>
          </div>
        </div>
      </Card>

      <div className="anim-stagger mb-4 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Boshlang'ich qoldiq" value={<CountUp value={card.opening} format={fmtMoney} />} icon={<IconScale size={18} />} tone="neutral" foot={fmtDate(range[0])} />
        <Kpi label="Kirim" value={<CountUp value={inflow} format={fmtMoney} />} icon={<IconArrowDownLeft size={18} />} tone="ok" foot={`${card.rows.filter((r) => r.d).length} ta operatsiya`} />
        <Kpi label="Chiqim" value={<CountUp value={outflow} format={fmtMoney} />} icon={<IconArrowUpRight size={18} />} tone="bad" foot={`${card.rows.filter((r) => r.k).length} ta operatsiya`} />
        <Kpi label="Oxirgi qoldiq" value={<CountUp value={closing} format={fmtMoney} />} icon={<IconBuildingBank size={18} />} foot={fmtDate(range[1])} />
      </div>

      <Card title={`${sourceName}: oborotka`}>
        <p className="px-5 text-[13px] text-[var(--ink-3)]">
          {state.company.name} · {fmtDate(range[0])} – {fmtDate(range[1])}
        </p>
        <TableWrap min={900}>
          <table className={table}>
            <thead>
              <tr>
                <th className={th}>Hujjat</th>
                <th className={th}>Kontragent / mazmuni</th>
                <th className={th}>Muqobil</th>
                <th className={`${th} text-right`}>Kirim</th>
                <th className={`${th} text-right`}>Chiqim</th>
                <th className={`${th} text-right`}>Qoldiq</th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-[var(--head)] font-medium">
                <td className={td} colSpan={5}>
                  Boshlang'ich qoldiq, {fmtDate(range[0])}
                </td>
                <td className={`${td} num`}>{fmtMoney(card.opening)}</td>
              </tr>
              {days.length === 0 && (
                <tr>
                  <td className={`${td} py-8 text-center text-[var(--ink-3)]`} colSpan={6}>
                    Bu davrda harakat bo'lmagan.
                  </td>
                </tr>
              )}
              {days.map(([date, rows]) => {
                const dIn = rows.reduce((s, r) => s + r.d, 0)
                const dOut = rows.reduce((s, r) => s + r.k, 0)
                return (
                  <Fragment key={date}>
                    <tr>
                      <td className={`${td} pt-4 text-[13px] font-semibold text-[var(--accent)]`} colSpan={3}>
                        {fmtDate(date)}
                      </td>
                      <td className={`${td} num pt-4 text-xs text-[var(--ok)]`}>{dIn ? `+${fmtMoney(dIn)}` : ''}</td>
                      <td className={`${td} num pt-4 text-xs text-[var(--bad)]`}>{dOut ? `−${fmtMoney(dOut)}` : ''}</td>
                      <td className={td} />
                    </tr>
                    {rows.map((r, i) => (
                      <tr key={i} className={rowLink} onClick={() => go(`/hujjat/${r.entry.docId}`)}>
                        <td className={`${td} font-medium`}>{docNo.get(r.entry.docId)}</td>
                        <td className={`${td} max-w-80`}>
                          <div className="truncate">{cpName(r.entry) || r.entry.text}</div>
                          {cpName(r.entry) && <div className="truncate text-xs text-[var(--ink-3)]">{r.entry.text}</div>}
                        </td>
                        <td className={`${td} text-[var(--ink-2)]`} title={accountName(r.corr)}>
                          {r.corr}
                        </td>
                        <td className={`${td} num text-[var(--ok)]`}>{r.d ? fmtMoney(r.d) : ''}</td>
                        <td className={`${td} num text-[var(--bad)]`}>{r.k ? fmtMoney(r.k) : ''}</td>
                        <td className={`${td} num font-medium`}>{fmtMoney(r.bal)}</td>
                      </tr>
                    ))}
                  </Fragment>
                )
              })}
              <tr className="bg-[var(--head)] font-semibold">
                <td className={td} colSpan={3}>
                  Jami aylanma va oxirgi qoldiq, {fmtDate(range[1])}
                </td>
                <td className={`${td} num`}>{fmtMoney(inflow)}</td>
                <td className={`${td} num`}>{fmtMoney(outflow)}</td>
                <td className={`${td} num`}>{fmtMoney(closing)}</td>
              </tr>
            </tbody>
          </table>
        </TableWrap>
      </Card>
    </>
  )
}
