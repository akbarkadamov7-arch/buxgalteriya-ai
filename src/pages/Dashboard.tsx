import { IconAlertTriangle, IconBuildingBank, IconCash, IconPlus, IconTrendingDown, IconTrendingUp } from '@tabler/icons-react'
import { balance, cashFlow, debtsByCounterparty, docTotals, DOC_TYPES, fmtMoney, fmtShort, lastMonths, profit, sortDocs, taxSummary } from '../core/engine'
import { today, useStore } from '../store'
import { Button, Card, CountUp, FlowChart, Kpi, PageHeader, Pill, TableWrap, fmtDate, fmtLongDate, go, monthShort, rowLink, table, td, th } from '../ui'
import { docSubject } from './Documents'

export function Dashboard() {
  const { state, ledger, cpMap } = useStore()
  const e = ledger.entries
  const recv = [...debtsByCounterparty(e, ['4010'])].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  const pay = [...debtsByCounterparty(e, ['6010'])].filter(([, v]) => v < 0)
  const p30 = profit(e, today(-29), today())
  const drafts = state.docs.filter((d) => d.status === 'draft')
  const recent = sortDocs(state.docs).reverse().slice(0, 6)
  const flow = cashFlow(e, lastMonths(6)).map((r) => ({ ...r, label: monthShort(r.period) }))
  const taxDue = taxSummary(e, '0000-01-01', today()).filter((t) => t.due > 0)

  return (
    <>
      <PageHeader
        title="Bosh sahifa"
        sub={fmtLongDate(new Date())}
        actions={
          <>
            <Button onClick={() => go('/yangi/purchase')}>
              <IconPlus size={16} /> Kirim
            </Button>
            <Button variant="primary" onClick={() => go('/yangi/sale')}>
              <IconPlus size={16} /> Realizatsiya
            </Button>
          </>
        }
      />

      <div className="anim-stagger mb-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Bankda" value={<CountUp value={balance(e, '5110')} format={fmtShort} />} icon={<IconBuildingBank size={18} />} foot={`${state.banks.length} ta hisob`} onClick={() => go('/bank')} />
        <Kpi label="Kassada" value={<CountUp value={balance(e, '5010')} format={fmtShort} />} icon={<IconCash size={18} />} tone="warn" foot="Naqd pul" onClick={() => go('/bank')} />
        <Kpi
          label="Bizga qarz (debitor)"
          value={<CountUp value={recv.reduce((s, [, v]) => s + v, 0)} format={fmtShort} />}
          icon={<IconTrendingUp size={18} />}
          tone="ok"
          foot={`${recv.length} ta xaridor`}
          onClick={() => go('/hisobot/qarz')}
        />
        <Kpi
          label="Bizning qarz (kreditor)"
          value={<CountUp value={-pay.reduce((s, [, v]) => s + v, 0)} format={fmtShort} />}
          icon={<IconTrendingDown size={18} />}
          tone="bad"
          foot={`${pay.length} ta yetkazib beruvchi`}
          onClick={() => go('/hisobot/qarz')}
        />
      </div>

      <div className="mb-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card title="Pul oqimlari (kirim va chiqim)">
          <div className="px-5 pb-4">
            <FlowChart data={flow} />
          </div>
        </Card>
        <Card title="Diqqat talab qiladi">
          <div className="px-5 pb-4 text-[13px]">
            <div className="flex items-center justify-between border-b border-[var(--line)] py-2.5">
              <span>30 kunlik foyda</span>
              <span className={`num font-semibold ${p30.result >= 0 ? 'text-[var(--ok)]' : 'text-[var(--bad)]'}`}>{(p30.result > 0 ? '+' : '') + fmtShort(p30.result)}</span>
            </div>
            {taxDue.map((t) => (
              <a key={t.kind} href="#/soliqlar" className="flex items-center justify-between border-b border-[var(--line)] py-2.5 hover:text-[var(--primary)]">
                <span>{t.kind} bo'yicha budjetga qarz</span>
                <Pill tone="warn">{fmtShort(t.due)}</Pill>
              </a>
            ))}
            {drafts.map((d) => (
              <a key={d.id} href={`#/hujjat/${d.id}`} className="flex items-center justify-between border-b border-[var(--line)] py-2.5 hover:text-[var(--primary)]">
                <span>
                  O'tkazilmagan: {DOC_TYPES[d.type].short} {d.number}
                </span>
                <Pill tone="accent">Qoralama</Pill>
              </a>
            ))}
            {ledger.notices.map((n) => (
              <a key={n.docId + n.message} href={`#/hujjat/${n.docId}`} className="flex gap-2 border-b border-[var(--line)] py-2.5 text-[var(--warn)]">
                <IconAlertTriangle size={15} className="mt-0.5 shrink-0" /> {n.message}
              </a>
            ))}
            {!taxDue.length && !drafts.length && !ledger.notices.length && <p className="py-3 text-[var(--ink-3)]">Hammasi joyida.</p>}
          </div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Card title="Bizga qarzdorlar">
          <div className="px-5 pb-4">
            {recv.length === 0 ? (
              <p className="py-3 text-[13px] text-[var(--ink-3)]">Hamma xaridorlar to'lagan.</p>
            ) : (
              recv.slice(0, 6).map(([id, v]) => (
                <div key={id} className="flex justify-between gap-2 border-b border-[var(--line)] py-2.5 text-[13px] last:border-b-0">
                  <span className="truncate">{cpMap.get(id)?.name}</span>
                  <span className="num font-medium">{fmtMoney(v)}</span>
                </div>
              ))
            )}
          </div>
        </Card>
        <Card title="So'nggi hujjatlar" action={<Button variant="ghost" onClick={() => go('/hujjatlar')}>Barchasi</Button>}>
          {recent.length === 0 ? (
            <div className="px-5 pb-5 text-[13px] text-[var(--ink-3)]">
              Hali hujjat yo'q. Boshlash uchun{' '}
              <a href="#/yangi/manual" className="font-medium text-[var(--primary)] hover:underline">
                boshlang'ich qoldiqlarni kiriting
              </a>{' '}
              yoki{' '}
              <a href="#/yangi/sale" className="font-medium text-[var(--primary)] hover:underline">
                birinchi sotuvni yarating
              </a>
              .
            </div>
          ) : (
          <TableWrap min={560}>
            <table className={table}>
              <thead>
                <tr>
                  <th className={th}>Sana</th>
                  <th className={th}>Hujjat</th>
                  <th className={th}>Kontragent / mazmuni</th>
                  <th className={`${th} text-right`}>Summa</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((d) => (
                  <tr key={d.id} onClick={() => go(`/hujjat/${d.id}`)} className={rowLink}>
                    <td className={td}>{fmtDate(d.date)}</td>
                    <td className={td}>
                      <span className="font-medium">{d.number}</span> <span className="text-[var(--ink-3)]">{DOC_TYPES[d.type].short}</span>
                    </td>
                    <td className={`${td} max-w-56 truncate`}>{docSubject(d, cpMap)}</td>
                    <td className={`${td} num font-medium`}>{fmtMoney(docTotals(d, state.rates).total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
          )}
        </Card>
      </div>
    </>
  )
}
