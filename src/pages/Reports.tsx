import { Fragment, useMemo, useState } from 'react'
import { accountName, getAccount } from '../core/accounts'
import { accountCard, balanceSheet, debtsByCounterparty, fmtMoney, fmtQty, osv, plRows, profit, reconciliation, type Tiyin } from '../core/engine'
import { useStore } from '../store'
import { AccountOptions, Button, Card, Empty, Field, PageHeader, Tabs, fmtDate, go, monthRange, td, th } from '../ui'

export type ReportTab = 'osv' | 'card' | 'debts' | 'stock' | 'pl' | 'balance' | 'recon'
type Tab = ReportTab

const money = (v: Tiyin) => (v ? fmtMoney(v) : '')

export function Reports({ initialTab, initialAccount }: { initialTab?: Tab; initialAccount?: string }) {
  const [tab, setTab] = useState<Tab>(initialTab ?? 'osv')
  const [range, setRange] = useState(monthRange)
  const [account, setAccount] = useState(initialAccount ?? '5110')
  const { state } = useStore()
  const [cpId, setCpId] = useState(state.counterparties[0]?.id ?? '')
  const pointInTime = tab === 'debts' || tab === 'balance'

  return (
    <>
      <PageHeader title="Hisobotlar" sub="Hammasi o'tkazilgan hujjatlarning provodkalaridan quriladi" actions={<Button onClick={() => window.print()}>Chop etish</Button>} />
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          ['osv', 'Oborotno-saldo qaydnoma'],
          ['balance', 'Buxgalteriya balansi'],
          ['pl', 'Moliyaviy natijalar'],
          ['card', 'Hisob kartochkasi'],
          ['debts', 'Qarzdorlik'],
          ['recon', 'Solishtirma dalolatnoma'],
          ['stock', 'Ombor qoldiqlari'],
        ]}
      />
      {tab !== 'stock' && (
        <div className="no-print mb-4 flex flex-wrap items-end gap-3">
          {tab === 'recon' && (
            <Field label="Kontragent" className="w-72">
              <select value={cpId} onChange={(e) => setCpId(e.target.value)}>
                {state.counterparties.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {!pointInTime && (
            <Field label="Davr boshi" className="w-40">
              <input type="date" value={range[0]} onChange={(e) => setRange([e.target.value, range[1]])} />
            </Field>
          )}
          <Field label={pointInTime ? 'Sana holatiga' : 'Davr oxiri'} className="w-40">
            <input type="date" value={range[1]} onChange={(e) => setRange([range[0], e.target.value])} />
          </Field>
          {tab === 'card' && (
            <Field label="Hisobvaraq" className="w-72">
              <select value={account} onChange={(e) => setAccount(e.target.value)}>
                <AccountOptions />
              </select>
            </Field>
          )}
        </div>
      )}
      {tab === 'osv' && (
        <Osv
          from={range[0]}
          to={range[1]}
          onOpen={(code) => {
            setAccount(code)
            setTab('card')
          }}
        />
      )}
      {tab === 'card' && <AccountCard code={account} from={range[0]} to={range[1]} />}
      {tab === 'debts' && <Debts to={range[1]} />}
      {tab === 'stock' && <Stock />}
      {tab === 'pl' && <ProfitLoss from={range[0]} to={range[1]} />}
      {tab === 'balance' && <BalanceView to={range[1]} />}
      {tab === 'recon' && (cpId ? <Recon cpId={cpId} from={range[0]} to={range[1]} /> : <Card><Empty title="Kontragent yo'q" text="Avval ma'lumotnomaga kontragent qo'shing." /></Card>)}
    </>
  )
}

function BalanceView({ to }: { to: string }) {
  const { ledger, state } = useStore()
  const bs = balanceSheet(ledger.entries, to)
  const block = (title: string, rows: { label: string; amount: Tiyin }[], total: Tiyin) => (
    <Card title={title} className="pb-2">
      <div className="px-5 text-[13px]">
        {rows.map((r) => (
          <div key={r.label} className="flex justify-between border-b border-[var(--line)] py-2.5">
            <span>{r.label}</span>
            <span className="num">{fmtMoney(r.amount)}</span>
          </div>
        ))}
        <div className="flex justify-between py-3 text-[15px] font-semibold">
          <span>Jami</span>
          <span className="num">{fmtMoney(total)}</span>
        </div>
      </div>
    </Card>
  )
  return (
    <>
      <p className="mb-3 text-[13px] text-[var(--ink-2)]">
        {state.company.name} · {fmtDate(to)} holatiga. Soddalashtirilgan 1-shakl.
      </p>
      <div className="grid gap-5 md:grid-cols-2">
        {block('Aktiv', bs.assets, bs.totalAssets)}
        {block('Passiv', bs.liabilities, bs.totalLiabilities)}
      </div>
      <p className={`mt-3 text-[13px] ${bs.totalAssets === bs.totalLiabilities ? 'text-[var(--ok)]' : 'text-[var(--bad)]'}`}>
        {bs.totalAssets === bs.totalLiabilities ? 'Aktiv va passiv teng.' : `Farq: ${fmtMoney(bs.totalAssets - bs.totalLiabilities)}`}
      </p>
    </>
  )
}

function Recon({ cpId, from, to }: { cpId: string; from: string; to: string }) {
  const { ledger, state, cpMap } = useStore()
  const r = reconciliation(ledger.entries, cpId, from, to)
  const docNo = new Map(state.docs.map((d) => [d.id, d.number]))
  const side = (v: Tiyin) => (v > 0 ? `${cpMap.get(cpId)?.name} bizga qarz: ${fmtMoney(v)}` : v < 0 ? `Biz ${cpMap.get(cpId)?.name}ga qarzmiz: ${fmtMoney(-v)}` : "Qarz yo'q")
  return (
    <Card>
      <div className="px-5 pt-4 text-[13px]">
        <div className="text-[15px] font-semibold">Hisob-kitoblarni solishtirish dalolatnomasi</div>
        <div className="text-[var(--ink-2)]">
          {state.company.name} va {cpMap.get(cpId)?.name} · {fmtDate(from)} – {fmtDate(to)}
        </div>
      </div>
      <div className="overflow-x-auto px-3 pt-3 pb-3">
        <table className="w-full min-w-[640px] text-[13px]">
          <thead>
            <tr>
              <th className={th}>Sana</th>
              <th className={th}>Hujjat</th>
              <th className={th}>Mazmuni</th>
              <th className={`${th} text-right`}>Debet</th>
              <th className={`${th} text-right`}>Kredit</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className={td} colSpan={3}>
                Boshlang'ich qoldiq
              </td>
              <td className={`${td} num`}>{r.opening > 0 ? fmtMoney(r.opening) : ''}</td>
              <td className={`${td} num`}>{r.opening < 0 ? fmtMoney(-r.opening) : ''}</td>
            </tr>
            {r.rows.map((x, i) => (
              <tr key={i} className="cursor-pointer hover:bg-[var(--hover)]" onClick={() => go(`/hujjat/${x.entry.docId}`)}>
                <td className={td}>{fmtDate(x.entry.date)}</td>
                <td className={`${td} font-medium`}>{docNo.get(x.entry.docId)}</td>
                <td className={td}>{x.entry.text}</td>
                <td className={`${td} num`}>{x.ours > 0 ? fmtMoney(x.ours) : ''}</td>
                <td className={`${td} num`}>{x.ours < 0 ? fmtMoney(-x.ours) : ''}</td>
              </tr>
            ))}
            <tr className="font-semibold">
              <td className={`${td} border-[var(--line-strong)]`} colSpan={3}>
                Davr aylanmasi
              </td>
              <td className={`${td} num border-[var(--line-strong)]`}>{fmtMoney(r.rows.reduce((s, x) => s + Math.max(x.ours, 0), 0))}</td>
              <td className={`${td} num border-[var(--line-strong)]`}>{fmtMoney(r.rows.reduce((s, x) => s + Math.max(-x.ours, 0), 0))}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="px-5 pb-4 text-[14px] font-semibold">
        {fmtDate(to)} holatiga: {side(r.closing)}
      </p>
    </Card>
  )
}

function Osv({ from, to, onOpen }: { from: string; to: string; onOpen: (code: string) => void }) {
  const { ledger } = useStore()
  const rows = useMemo(() => osv(ledger.entries, from, to), [ledger.entries, from, to])
  const sum = (k: 'openD' | 'openK' | 'turnD' | 'turnK' | 'closeD' | 'closeK') => rows.reduce((s, r) => s + r[k], 0)
  if (rows.length === 0) return <Card><Empty title="Bu davrda harakat yo'q" text="Boshqa davrni tanlang yoki hujjatlarni o'tkazing." /></Card>
  const head = (
    <>
      <tr>
        <th className={th} rowSpan={2}>Hisobvaraq</th>
        <th className={`${th} text-center`} colSpan={2}>Boshlang'ich qoldiq</th>
        <th className={`${th} text-center`} colSpan={2}>Davr aylanmasi</th>
        <th className={`${th} text-center`} colSpan={2}>Oxirgi qoldiq</th>
      </tr>
      <tr>
        {['Дт', 'Кт', 'Дт', 'Кт', 'Дт', 'Кт'].map((h, i) => (
          <th key={i} className={`${th} text-right`}>{h}</th>
        ))}
      </tr>
    </>
  )
  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[820px] text-[13px]">
        <thead>{head}</thead>
        <tbody>
          {rows.map((r, i) => {
            // Guruh (masalan 2900) birinchi subschyotidan oldin, uning jami bilan chiqadi.
            const parent = getAccount(r.code)?.parent
            const newGroup = parent && parent !== getAccount(rows[i - 1]?.code ?? '')?.parent
            const kids = newGroup ? rows.filter((x) => getAccount(x.code)?.parent === parent) : []
            const g = (k: 'openD' | 'openK' | 'turnD' | 'turnK' | 'closeD' | 'closeK') => kids.reduce((s, x) => s + x[k], 0)
            return (
            <Fragment key={r.code}>
            {newGroup && (
              <tr className="bg-[var(--head)] font-semibold">
                <td className={td}>
                  {parent} <span className="font-normal text-[var(--ink-2)]">{accountName(parent)}</span>
                </td>
                {(['openD', 'openK', 'turnD', 'turnK', 'closeD', 'closeK'] as const).map((k) => (
                  <td key={k} className={`${td} num`}>
                    {money(g(k))}
                  </td>
                ))}
              </tr>
            )}
            <tr className="cursor-pointer hover:bg-[var(--hover)]" onClick={() => onOpen(r.code)} title="Kartochkani ochish">
              <td className={`${td} pl-6`}>
                <span className="font-medium">{r.code}</span> <span className="text-[var(--ink-2)]">{accountName(r.code)}</span>
              </td>
              <td className={`${td} num`}>{money(r.openD)}</td>
              <td className={`${td} num`}>{money(r.openK)}</td>
              <td className={`${td} num`}>{money(r.turnD)}</td>
              <td className={`${td} num`}>{money(r.turnK)}</td>
              <td className={`${td} num`}>{money(r.closeD)}</td>
              <td className={`${td} num`}>{money(r.closeK)}</td>
            </tr>
            </Fragment>
            )
          })}
          <tr className="font-semibold">
            <td className={`${td} border-[var(--line-strong)]`}>Jami</td>
            {(['openD', 'openK', 'turnD', 'turnK', 'closeD', 'closeK'] as const).map((k) => (
              <td key={k} className={`${td} num border-[var(--line-strong)]`}>{fmtMoney(sum(k))}</td>
            ))}
          </tr>
        </tbody>
      </table>
    </Card>
  )
}

function AccountCard({ code, from, to }: { code: string; from: string; to: string }) {
  const { ledger, state, cpMap } = useStore()
  const card = useMemo(() => accountCard(ledger.entries, code, from, to), [ledger.entries, code, from, to])
  const docNo = new Map(state.docs.map((d) => [d.id, d.number]))
  const bal = (v: Tiyin) => (v >= 0 ? `Дт ${fmtMoney(v)}` : `Кт ${fmtMoney(-v)}`)
  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[820px] text-[13px]">
        <thead>
          <tr>
            <th className={th}>Sana</th>
            <th className={th}>Hujjat</th>
            <th className={th}>Mazmuni</th>
            <th className={th}>Muqobil</th>
            <th className={`${th} text-right`}>Дт</th>
            <th className={`${th} text-right`}>Кт</th>
            <th className={`${th} text-right`}>Qoldiq</th>
          </tr>
        </thead>
        <tbody>
          <tr className="text-[var(--ink-2)]">
            <td className={td} colSpan={6}>Boshlang'ich qoldiq</td>
            <td className={`${td} num`}>{bal(card.opening)}</td>
          </tr>
          {card.rows.map((r, i) => {
            const cp = r.entry.debitCp ?? r.entry.creditCp
            return (
              <tr key={i} className="cursor-pointer hover:bg-[var(--hover)]" onClick={() => go(`/hujjat/${r.entry.docId}`)}>
                <td className={td}>{fmtDate(r.entry.date)}</td>
                <td className={`${td} font-medium`}>{docNo.get(r.entry.docId)}</td>
                <td className={td}>
                  {r.entry.text}
                  {cp && <span className="text-[var(--ink-3)]"> · {cpMap.get(cp)?.name}</span>}
                </td>
                <td className={td} title={accountName(r.corr)}>{r.corr}</td>
                <td className={`${td} num`}>{money(r.d)}</td>
                <td className={`${td} num`}>{money(r.k)}</td>
                <td className={`${td} num`}>{bal(r.bal)}</td>
              </tr>
            )
          })}
          <tr className="font-semibold">
            <td className={`${td} border-[var(--line-strong)]`} colSpan={6}>Oxirgi qoldiq</td>
            <td className={`${td} num border-[var(--line-strong)]`}>{bal(card.opening + card.rows.reduce((s, r) => s + r.d - r.k, 0))}</td>
          </tr>
        </tbody>
      </table>
    </Card>
  )
}

function Debts({ to }: { to: string }) {
  const { ledger, cpMap } = useStore()
  const recv = [...debtsByCounterparty(ledger.entries, ['4010', '6310'], to)].filter(([, v]) => v > 0)
  const pay = [...debtsByCounterparty(ledger.entries, ['6010', '4310'], to)].filter(([, v]) => v < 0)
  const block = (title: string, rows: [string, Tiyin][], sign: 1 | -1) => (
    <Card className="overflow-x-auto">
      <div className="px-4 pt-3 text-[13px] font-semibold">{title}</div>
      {rows.length === 0 ? (
        <p className="px-4 py-4 text-[13px] text-[var(--ink-3)]">Qarz yo'q.</p>
      ) : (
        <table className="w-full text-[13px]">
          <tbody>
            {rows
              .sort((a, b) => sign * (b[1] - a[1]))
              .map(([id, v]) => (
                <tr key={id}>
                  <td className={td}>{cpMap.get(id)?.name ?? id}</td>
                  <td className={`${td} num font-medium`}>{fmtMoney(sign * v)}</td>
                </tr>
              ))}
            <tr className="font-semibold">
              <td className={`${td} border-[var(--line-strong)]`}>Jami</td>
              <td className={`${td} num border-[var(--line-strong)]`}>{fmtMoney(rows.reduce((s, [, v]) => s + sign * v, 0))}</td>
            </tr>
          </tbody>
        </table>
      )}
    </Card>
  )
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {block('Bizga qarzdorlar (debitorlar)', recv, 1)}
      {block('Bizning qarzlarimiz (kreditorlar)', pay, -1)}
    </div>
  )
}

function Stock() {
  const { ledger, state } = useStore()
  const goods = state.items.filter((i) => i.kind === 'goods')
  const total = goods.reduce((s, i) => s + (ledger.stock.get(i.id)?.value ?? 0), 0)
  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-[13px]">
        <thead>
          <tr>
            <th className={th}>Tovar</th>
            <th className={`${th} text-right`}>Qoldiq</th>
            <th className={`${th} text-right`}>O'rtacha tannarx</th>
            <th className={`${th} text-right`}>Summa (2900)</th>
          </tr>
        </thead>
        <tbody>
          {goods.map((i) => {
            const s = ledger.stock.get(i.id) ?? { qty: 0, value: 0 }
            return (
              <tr key={i.id}>
                <td className={td}>{i.name}</td>
                <td className={`${td} num ${s.qty < 0 ? 'text-[var(--bad)]' : ''}`}>
                  {fmtQty(s.qty)} {i.unit}
                </td>
                <td className={`${td} num`}>{s.qty > 0 ? fmtMoney(Math.round(s.value / s.qty)) : '—'}</td>
                <td className={`${td} num`}>{fmtMoney(s.value)}</td>
              </tr>
            )
          })}
          <tr className="font-semibold">
            <td className={`${td} border-[var(--line-strong)]`} colSpan={3}>Jami</td>
            <td className={`${td} num border-[var(--line-strong)]`}>{fmtMoney(total)}</td>
          </tr>
        </tbody>
      </table>
    </Card>
  )
}

function ProfitLoss({ from, to }: { from: string; to: string }) {
  const { ledger } = useStore()
  const rows = plRows(ledger.entries, from, to)
  const p = profit(ledger.entries, from, to)
  return (
    <Card className="max-w-2xl p-5 text-[13px]">
      {rows.length === 0 && <p className="py-2 text-[var(--ink-3)]">Bu davrda daromad va xarajat yo'q.</p>}
      {rows.map((r) => (
        <div key={r.code} className="flex justify-between border-t border-[var(--line)] py-2.5 first:border-t-0">
          <span>
            <span className="font-medium">{r.code}</span> {accountName(r.code)}
          </span>
          <span className={`num ${r.income ? '' : 'text-[var(--ink-2)]'}`}>
            {r.income ? '' : '− '}
            {fmtMoney(r.amount)}
          </span>
        </div>
      ))}
      <div className="mt-2 flex justify-between border-t border-[var(--line-strong)] pt-3 text-base font-semibold">
        <span>{p.result >= 0 ? 'Foyda' : 'Zarar'}</span>
        <span className={`num ${p.result >= 0 ? 'text-[var(--ok)]' : 'text-[var(--bad)]'}`}>{fmtMoney(Math.abs(p.result))}</span>
      </div>
      <p className="mt-3 text-xs text-[var(--ink-3)]">Foyda solig'isiz. Oyni yopish provodkalari natijaga ta'sir qilmaydi.</p>
    </Card>
  )
}
