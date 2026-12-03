import { useState } from 'react'
import { IconCash, IconPlus, IconReceiptTax, IconUserCheck, IconWallet } from '@tabler/icons-react'
import { balance, fmtMoney, type Employee } from '../core/engine'
import { uid, useStore } from '../store'
import { Button, Card, Empty, Field, Kpi, MoneyInput, PageHeader, Pill, TableWrap, go, rowLink, table, td, th } from '../ui'
import { DocTable } from './Documents'

export function StaffPage() {
  const { state, ledger, upsert } = useStore()
  const [edit, setEdit] = useState<Employee | null>(null)
  const [err, setErr] = useState('')
  const active = state.employees.filter((e) => e.active)
  const fund = active.reduce((s, e) => s + e.salary, 0)
  const toPay = -balance(ledger.entries, '6710')

  const save = () => {
    if (!edit) return
    if (!edit.name.trim()) return setErr('F.I.Sh.ni kiriting')
    if (!(edit.salary > 0)) return setErr("Oylik maosh noldan katta bo'lsin")
    upsert('employees', { ...edit, name: edit.name.trim() })
    setEdit(null)
    setErr('')
  }

  return (
    <>
      <PageHeader
        title="Xodimlar"
        sub="Kadrlar, ish haqi hisoblash va to'lash"
        actions={
          <>
            <Button onClick={() => setEdit({ id: uid(), name: '', position: '', salary: 0, active: true })}>
              <IconPlus size={16} /> Xodim
            </Button>
            {toPay > 0 && <Button onClick={() => go(`/yangi/bankOut?corr=6710&amount=${toPay}`)}>Ish haqini to'lash</Button>}
            <Button variant="primary" onClick={() => go('/yangi/payroll')}>
              Ish haqi hisoblash
            </Button>
          </>
        }
      />
      <div className="mb-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Faol xodimlar" value={`${active.length} ta`} icon={<IconUserCheck size={18} />} />
        <Kpi label="Oylik fondi" value={fmtMoney(fund)} icon={<IconWallet size={18} />} tone="violet" foot="Hisoblanadigan summa" />
        <Kpi
          label="Soliqlar (bir oy)"
          value={fmtMoney(Math.round((fund * (state.rates.pit + state.rates.social)) / 100))}
          icon={<IconReceiptTax size={18} />}
          tone="warn"
          foot={`JShDS ${state.rates.pit}% + ijtimoiy ${state.rates.social}%`}
        />
        <Kpi label="To'lanmagan ish haqi" value={fmtMoney(Math.max(toPay, 0))} icon={<IconCash size={18} />} tone={toPay > 0 ? 'bad' : 'ok'} foot="6710 hisobvarag'i qoldig'i" />
      </div>

      {edit && (
        <Card className="mb-5 p-5" title={state.employees.some((e) => e.id === edit.id) ? 'Xodimni tahrirlash' : 'Yangi xodim'}>
          <div className="grid gap-3 sm:grid-cols-4">
            <Field label="F.I.Sh." className="sm:col-span-2">
              <input autoFocus value={edit.name} onChange={(e) => (setEdit({ ...edit, name: e.target.value }), setErr(''))} placeholder="Aliyev Vali" />
            </Field>
            <Field label="Lavozimi">
              <input value={edit.position} onChange={(e) => setEdit({ ...edit, position: e.target.value })} placeholder="Menejer" />
            </Field>
            <Field label="Oylik maosh">
              <MoneyInput value={edit.salary} onChange={(salary) => (setEdit({ ...edit, salary }), setErr(''))} />
            </Field>
          </div>
          <label className="mt-3 flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> Ishlayapti (ish haqi hisoblashga qo'shiladi)
          </label>
          {err && <p className="mt-2 text-[13px] text-[var(--bad)]">{err}</p>}
          <div className="mt-4 flex gap-2">
            <Button variant="primary" onClick={save}>
              Saqlash
            </Button>
            <Button variant="ghost" onClick={() => (setEdit(null), setErr(''))}>
              Bekor qilish
            </Button>
          </div>
        </Card>
      )}

      <Card title="Xodimlar ro'yxati" className="mb-5">
        {state.employees.length === 0 ? (
          <Empty title="Xodim qo'shing" text="Ish haqi hisoblash uchun xodimlar va ularning maoshi kerak." />
        ) : (
          <TableWrap min={600}>
            <table className={table}>
              <thead>
                <tr>
                  <th className={th}>F.I.Sh.</th>
                  <th className={th}>Lavozimi</th>
                  <th className={th}>Holati</th>
                  <th className={`${th} text-right`}>Oylik maosh</th>
                  <th className={`${th} text-right`}>Qo'lga (JShDSsiz)</th>
                </tr>
              </thead>
              <tbody>
                {state.employees.map((e) => (
                  <tr key={e.id} className={rowLink} onClick={() => setEdit(e)}>
                    <td className={`${td} font-medium`}>{e.name}</td>
                    <td className={td}>{e.position}</td>
                    <td className={td}>{e.active ? <Pill tone="ok">Ishlayapti</Pill> : <Pill>Bo'shagan</Pill>}</td>
                    <td className={`${td} num`}>{fmtMoney(e.salary)}</td>
                    <td className={`${td} num`}>{fmtMoney(e.salary - Math.round((e.salary * state.rates.pit) / 100))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Card>

      <DocTable types={['payroll']} title="Ish haqi hisoblash hujjatlari" />
    </>
  )
}
