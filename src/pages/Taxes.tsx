import { useState } from 'react'
import { IconCalendarDue, IconFileInvoice, IconReceiptTax, IconUsers } from '@tabler/icons-react'
import { balance, corrOf, fmtMoney, monthEnd, profit, sortDocs, taxSummary, type TaxKind } from '../core/engine'
import { prevPeriod, useStore } from '../store'
import { Button, Card, Empty, Field, Kpi, PageHeader, Pill, TableWrap, fmtDate, fmtPeriod, go, rowLink, table, td, th } from '../ui'

const TAX_NAME: Record<TaxKind, string> = {
  QQS: "Qo'shilgan qiymat solig'i (QQS)",
  JShDS: "Jismoniy shaxslardan olinadigan daromad solig'i (JShDS)",
  Ijtimoiy: 'Ijtimoiy soliq',
  Foyda: "Foyda solig'i",
}

export function TaxesPage() {
  const { state, ledger } = useStore()
  const [period, setPeriod] = useState(prevPeriod)
  const from = `${period}-01`
  const to = monthEnd(period)
  const e = ledger.entries
  const rows = taxSummary(e, from, to)
  const byKind = (k: TaxKind) => rows.find((r) => r.kind === k)!

  const vat = byKind('QQS')
  const vatInputLeft = balance(e, '4410', to) // hali hisobga olinmagan xarid QQSi
  const pr = profit(e, from, to)
  const profitTax = Math.max(0, Math.round((pr.result * state.rates.profit) / 100))

  const payments = sortDocs(
    state.docs.filter((d) => d.status === 'posted' && (d.type === 'bankOut' || d.type === 'cashOut') && ['6410', '6520'].includes(corrOf(d))),
  ).reverse()

  const pay = (kind: TaxKind, amount: number) =>
    go(`/yangi/bankOut?corr=${kind === 'Ijtimoiy' ? '6520' : '6410'}&tax=${kind}&amount=${Math.max(amount, 0)}`)

  return (
    <>
      <PageHeader
        title="Soliqlar va hisobotlar"
        sub="Provodkalardan avtomatik hisoblanadi"
        actions={
          <>
            <Button variant="primary" onClick={() => go('/hisobot-topshirish')}>
              Hisobotlarni tayyorlash
            </Button>
            <Field label="Davr" className="w-44">
              <input type="month" value={period} onChange={(ev) => ev.target.value && setPeriod(ev.target.value)} />
            </Field>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi
          label="QQS bo'yicha budjetga qarz"
          value={fmtMoney(Math.max(vat.due, 0))}
          icon={<IconFileInvoice size={18} />}
          foot={`Davrda hisoblangan ${fmtMoney(vat.accrued)} · hisobga olinmagan xarid QQSi ${fmtMoney(Math.max(vatInputLeft, 0))}`}
        />
        <Kpi label="Foyda solig'i (taxminiy)" value={fmtMoney(profitTax)} icon={<IconReceiptTax size={18} />} tone="warn" foot={`${state.rates.profit}% × davr foydasi ${fmtMoney(pr.result)}`} />
        <Kpi
          label="JShDS va ijtimoiy soliq"
          value={fmtMoney(byKind('JShDS').accrued + byKind('Ijtimoiy').accrued)}
          icon={<IconUsers size={18} />}
          tone="bad"
          foot={`JShDS ${fmtMoney(byKind('JShDS').accrued)} · ijtimoiy ${fmtMoney(byKind('Ijtimoiy').accrued)}`}
        />
        <Kpi label="Hisobot davri" value={fmtPeriod(period)} icon={<IconCalendarDue size={18} />} tone="violet" foot={`${fmtDate(from)} – ${fmtDate(to)}`} />
      </div>

      <Card title="Soliq majburiyatlari" className="mb-5">
        <TableWrap min={880}>
          <table className={table}>
            <thead>
              <tr>
                <th className={th}>Soliq turi</th>
                <th className={`${th} text-right`}>Hisoblangan</th>
                <th className={`${th} text-right`}>Hisobga olingan</th>
                <th className={`${th} text-right`}>To'langan</th>
                <th className={`${th} text-right`}>Budjetga qarz (jami)</th>
                <th className={th}>Holati</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const status =
                  r.due > 0 ? (
                    <Pill tone="warn">To'lanmagan</Pill>
                  ) : r.due < 0 ? (
                    <Pill tone="accent">Ortiqcha to'langan</Pill>
                  ) : r.accrued && !r.paid && r.credited ? (
                    <Pill tone="violet">Hisobga olindi</Pill>
                  ) : r.accrued ? (
                    <Pill tone="ok">To'langan</Pill>
                  ) : (
                    <Pill>Hisoblanmagan</Pill>
                  )
                return (
                  <tr key={r.kind}>
                    <td className={`${td} font-medium`}>{TAX_NAME[r.kind]}</td>
                    <td className={`${td} num`}>{fmtMoney(r.accrued)}</td>
                    <td className={`${td} num`}>{r.credited ? fmtMoney(r.credited) : '—'}</td>
                    <td className={`${td} num`}>{fmtMoney(r.paid)}</td>
                    <td className={`${td} num font-semibold`}>{fmtMoney(r.due)}</td>
                    <td className={td}>{status}</td>
                    <td className={`${td} text-right`}>
                      {r.due > 0 && (
                        <Button onClick={() => pay(r.kind, r.due)} className="min-h-8 px-3 py-1">
                          To'lash
                        </Button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </TableWrap>
        <p className="px-5 pb-4 text-xs text-[var(--ink-3)]">
          QQS xarid bo'yicha "Oyni yopish" hujjatida hisobga olinadi. Foyda solig'i dastur tomonidan avtomatik hisoblanmaydi: summasini qo'lda operatsiya bilan 9910/6410 orqali kiriting.
        </p>
      </Card>

      <Card title="Soliq to'lovlari tarixi">
        {payments.length === 0 ? (
          <Empty title="Soliq to'lovlari yo'q" text={'"To\'lash" tugmasi to\'lov hujjatini tayyorlab beradi.'} />
        ) : (
          <TableWrap min={640}>
            <table className={table}>
              <thead>
                <tr>
                  <th className={th}>Sana</th>
                  <th className={th}>Soliq turi</th>
                  <th className={th}>Maqsad</th>
                  <th className={th}>Holati</th>
                  <th className={`${th} text-right`}>Summa</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((d) => (
                  <tr key={d.id} className={rowLink} onClick={() => go(`/hujjat/${d.id}`)}>
                    <td className={td}>{fmtDate(d.date)}</td>
                    <td className={td}>{d.taxKind ? TAX_NAME[d.taxKind] : corrOf(d)}</td>
                    <td className={`${td} max-w-72 truncate`}>{d.comment}</td>
                    <td className={td}>
                      <Pill tone="ok">To'langan</Pill>
                    </td>
                    <td className={`${td} num font-medium`}>{fmtMoney(d.amount ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Card>
    </>
  )
}
