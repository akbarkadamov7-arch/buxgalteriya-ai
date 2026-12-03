import { useMemo, useState } from 'react'
import { accountName } from '../core/accounts'
import { fmtMoney } from '../core/engine'
import { today, useStore } from '../store'
import { AccountOptions, Card, Empty, Field, PageHeader, Pill, TableWrap, fmtDate, go, monthRange, rowLink, table, td, th } from '../ui'

const PAGE = 200

/** Tranzaksiyalar: barcha provodkalar jurnali (1C'dagi "Журнал проводок"). */
export function JournalPage() {
  const { state, ledger, cpMap } = useStore()
  // Standart davr: oxirgi 90 kun (joriy oy boshida jurnal bo'sh ko'rinmasligi uchun).
  const [range, setRange] = useState<[string, string]>(() => [today(-89), monthRange()[1]])
  const [account, setAccount] = useState('')
  const [q, setQ] = useState('')
  const docNo = useMemo(() => new Map(state.docs.map((d) => [d.id, d.number])), [state.docs])

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    return ledger.entries
      .filter((e) => e.date >= range[0] && e.date <= range[1])
      .filter((e) => !account || e.debit === account || e.credit === account)
      .filter((e) => {
        if (!s) return true
        const cp = cpMap.get(e.debitCp ?? e.creditCp ?? '')?.name ?? ''
        return `${e.text} ${cp} ${docNo.get(e.docId) ?? ''}`.toLowerCase().includes(s)
      })
      .reverse()
  }, [ledger.entries, range, account, q, cpMap, docNo])
  const total = rows.reduce((s, e) => s + e.amount, 0)

  return (
    <>
      <PageHeader title="Tranzaksiyalar" sub="Barcha provodkalar jurnali: hujjatlardan avtomatik yozilgan" />
      <Card className="mb-5 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Davr boshi" className="w-40">
            <input type="date" value={range[0]} onChange={(e) => setRange([e.target.value, range[1]])} />
          </Field>
          <Field label="Davr oxiri" className="w-40">
            <input type="date" value={range[1]} onChange={(e) => setRange([range[0], e.target.value])} />
          </Field>
          <Field label="Hisobvaraq" className="w-72">
            <select value={account} onChange={(e) => setAccount(e.target.value)}>
              <option value="">Barchasi</option>
              <AccountOptions />
            </select>
          </Field>
          <Field label="Qidirish" className="min-w-48 flex-1">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Mazmun, kontragent yoki hujjat raqami" />
          </Field>
        </div>
      </Card>
      <Card>
        {rows.length === 0 ? (
          <Empty title="Bu shartlarga mos provodka yo'q" text="Davrni kengaytiring yoki filtrni tozalang." />
        ) : (
          <>
            <TableWrap min={860}>
              <table className={table}>
                <thead>
                  <tr>
                    <th className={th}>Sana</th>
                    <th className={th}>Hujjat</th>
                    <th className={th}>Дт</th>
                    <th className={th}>Кт</th>
                    <th className={th}>Mazmuni</th>
                    <th className={`${th} text-right`}>Summa</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, PAGE).map((e, i) => {
                    const cp = e.debitCp ?? e.creditCp
                    return (
                      <tr key={i} className={rowLink} onClick={() => go(`/hujjat/${e.docId}`)}>
                        <td className={td}>{fmtDate(e.date)}</td>
                        <td className={`${td} font-medium`}>{docNo.get(e.docId)}</td>
                        <td className={td} title={accountName(e.debit)}>
                          {e.debit}
                        </td>
                        <td className={td} title={accountName(e.credit)}>
                          {e.credit}
                        </td>
                        <td className={`${td} max-w-80`}>
                          <span className="truncate">{e.text}</span>
                          {cp && <span className="text-[var(--ink-3)]"> · {cpMap.get(cp)?.name}</span>}
                          {e.tax && (
                            <span className="ml-1.5">
                              <Pill tone="accent">{e.tax}</Pill>
                            </span>
                          )}
                          {e.closing && (
                            <span className="ml-1.5">
                              <Pill tone="violet">Yopish</Pill>
                            </span>
                          )}
                        </td>
                        <td className={`${td} num font-medium`}>{fmtMoney(e.amount)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </TableWrap>
            <div className="flex justify-between border-t border-[var(--line)] px-5 py-3 text-[13px]">
              <span className="text-[var(--ink-2)]">
                {rows.length} ta provodka{rows.length > PAGE ? `, birinchi ${PAGE} tasi ko'rsatilgan` : ''}
              </span>
              <span className="num font-semibold">Jami: {fmtMoney(total)}</span>
            </div>
          </>
        )}
      </Card>
    </>
  )
}
