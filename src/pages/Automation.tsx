import { useState } from 'react'
import { IconFileImport, IconListCheck, IconPencil, IconPlus, IconRobot, IconTrash } from '@tabler/icons-react'
import { accountName } from '../core/accounts'
import { BUILTIN_RULES, type Rule } from '../core/bankImport'
import type { TaxKind } from '../core/engine'
import { uid, useStore } from '../store'
import { AccountOptions, Button, Card, Empty, Field, Kpi, PageHeader, Pill, TableWrap, Toggle, table, td, th } from '../ui'
import { ImportWizard } from './ImportWizard'
import { DraftsBar } from './Documents'

const DIR_LABEL = { in: 'Kirim', out: 'Chiqim', any: 'Har qanday' }

export function AutomationPage() {
  const store = useStore()
  const { state } = store
  const autoDocs = state.docs.filter((d) => d.source === 'bank-import')
  const pending = autoDocs.filter((d) => d.status === 'draft').length
  const [edit, setEdit] = useState<Rule | null>(null)
  const [showBuiltin, setShowBuiltin] = useState(false)

  return (
    <>
      <PageHeader
        title="Avtomatlashtirish markazi"
        sub="Bank ko'chirmasidagi to'lovlar qoidalar bo'yicha avtomatik hujjatga aylanadi"
        actions={
          <Button variant="primary" onClick={() => setEdit({ id: uid(), keyword: '', account: '9420', direction: 'out', enabled: true })}>
            <IconPlus size={16} /> Yangi qoida
          </Button>
        }
      />
      <div className="anim-stagger mb-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Faol qoidalar" value={`${state.rules.filter((r) => r.enabled).length} ta`} icon={<IconListCheck size={18} />} foot={`+ ${BUILTIN_RULES.length} ta standart`} />
        <Kpi label="Yuklangan fayllar" value={`${state.imports.length} ta`} icon={<IconFileImport size={18} />} tone="violet" />
        <Kpi label="Avtomatik yaratilgan" value={`${autoDocs.length} ta`} icon={<IconRobot size={18} />} tone="ok" foot="Bank ko'chirmasidan" />
        <Kpi label="Tasdiqlash kutilmoqda" value={`${pending} ta`} icon={<IconPencil size={18} />} tone={pending ? 'warn' : 'neutral'} foot="Qoralama holatida" />
      </div>

      <DraftsBar source="bank-import" />

      <ImportWizard />

      {edit && <RuleEditor rule={edit} onClose={() => setEdit(null)} />}

      <div className="mt-6 mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-semibold">Qoidalar</h2>
        <Button variant="ghost" onClick={() => setShowBuiltin((v) => !v)}>
          {showBuiltin ? 'Standart qoidalarni yashirish' : `Standart qoidalar (${BUILTIN_RULES.length})`}
        </Button>
      </div>
      {state.rules.length === 0 ? (
        <Card>
          <Empty title="Qoida yo'q" text='Masalan: to&apos;lov maqsadida "ijara" so&apos;zi bo&apos;lsa, 9420 hisobvarag&apos;iga yozilsin.' />
        </Card>
      ) : (
        <div className="anim-stagger grid gap-4 md:grid-cols-2">
          {state.rules.map((r) => (
            <Card key={r.id} className="lift flex items-center gap-4 p-5">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[16px] font-semibold">"{r.keyword}" → {r.account}</div>
                <div className="truncate text-[13px] text-[var(--ink-2)]">
                  {DIR_LABEL[r.direction]} · {accountName(r.account)}
                  {r.taxKind ? ` · ${r.taxKind}` : ''}
                </div>
              </div>
              <button type="button" aria-label="Qoidani tahrirlash" onClick={() => setEdit(r)} className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-[var(--ink-3)] hover:bg-[var(--hover)]">
                <IconPencil size={16} />
              </button>
              <Toggle label={`"${r.keyword}" qoidasi`} checked={r.enabled} onChange={(enabled) => store.upsert('rules', { ...r, enabled })} />
            </Card>
          ))}
        </div>
      )}
      {showBuiltin && (
        <Card className="mt-4" title="Standart qoidalar">
          <p className="px-5 text-[13px] text-[var(--ink-3)]">Sizning qoidalaringiz mos kelmasa ishlatiladi. O'zgartirish uchun shu kalit so'z bilan o'z qoidangizni qo'shing.</p>
          <TableWrap min={520}>
            <table className={table}>
              <thead>
                <tr>
                  <th className={th}>Kalit so'z</th>
                  <th className={th}>Yo'nalish</th>
                  <th className={th}>Hisobvaraq</th>
                </tr>
              </thead>
              <tbody>
                {BUILTIN_RULES.map((r) => (
                  <tr key={r.id}>
                    <td className={`${td} font-medium`}>"{r.keyword}"</td>
                    <td className={td}>{DIR_LABEL[r.direction]}</td>
                    <td className={td}>
                      {r.account} · {accountName(r.account)}
                      {r.taxKind ? ` · ${r.taxKind}` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        </Card>
      )}

      <Card title="Oxirgi yuklashlar" className="mt-6">
        {state.imports.length === 0 ? (
          <p className="px-5 pb-5 text-[13px] text-[var(--ink-3)]">Hali fayl yuklanmagan.</p>
        ) : (
          <TableWrap min={560}>
            <table className={table}>
              <thead>
                <tr>
                  <th className={th}>Vaqt</th>
                  <th className={th}>Fayl</th>
                  <th className={th}>Natija</th>
                  <th className={th}>Holati</th>
                </tr>
              </thead>
              <tbody>
                {state.imports.map((l) => (
                  <tr key={l.id}>
                    <td className={td}>{new Date(l.at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}</td>
                    <td className={`${td} max-w-60 truncate`}>{l.file}</td>
                    <td className={td}>
                      {l.rows} ta qatordan {l.created} ta hujjat yaratildi{l.skipped ? `, ${l.skipped} ta o'tkazib yuborildi` : ''}
                    </td>
                    <td className={td}>
                      <Pill tone="ok">Bajarildi</Pill>
                    </td>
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

function RuleEditor({ rule, onClose }: { rule: Rule; onClose: () => void }) {
  const store = useStore()
  const [r, setR] = useState(rule)
  const [err, setErr] = useState('')
  const exists = store.state.rules.some((x) => x.id === rule.id)
  const save = () => {
    if (!r.keyword.trim()) return setErr("Kalit so'zni kiriting")
    if (r.account === '6410' && !r.taxKind) return setErr('6410 uchun soliq turini tanlang')
    store.upsert('rules', { ...r, keyword: r.keyword.trim() })
    onClose()
  }
  return (
    <Card className="mt-5 p-5" title={exists ? 'Qoidani tahrirlash' : 'Yangi qoida'}>
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="To'lov maqsadida uchrasa" hint="Katta-kichik harf farq qilmaydi">
          <input autoFocus value={r.keyword} onChange={(e) => (setR({ ...r, keyword: e.target.value }), setErr(''))} placeholder="ijara" />
        </Field>
        <Field label="Yo'nalish">
          <select value={r.direction} onChange={(e) => setR({ ...r, direction: e.target.value as Rule['direction'] })}>
            <option value="out">Chiqim</option>
            <option value="in">Kirim</option>
            <option value="any">Har qanday</option>
          </select>
        </Field>
        <Field label="Hisobvaraq">
          <select value={r.account} onChange={(e) => setR({ ...r, account: e.target.value, taxKind: e.target.value === '6520' ? 'Ijtimoiy' : e.target.value === '6410' ? r.taxKind : undefined })}>
            <AccountOptions exclude={['5110']} />
          </select>
        </Field>
        {r.account === '6410' && (
          <Field label="Soliq turi">
            <select value={r.taxKind ?? ''} onChange={(e) => setR({ ...r, taxKind: (e.target.value || undefined) as TaxKind | undefined })}>
              <option value="">Tanlang</option>
              <option value="QQS">QQS</option>
              <option value="JShDS">JShDS</option>
              <option value="Foyda">Foyda solig'i</option>
            </select>
          </Field>
        )}
      </div>
      {err && <p className="mt-2 text-[13px] text-[var(--bad)]">{err}</p>}
      <div className="mt-4 flex gap-2">
        <Button variant="primary" onClick={save}>
          Saqlash
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Bekor qilish
        </Button>
        {exists && (
          <Button variant="danger" className="ml-auto" onClick={() => (store.remove('rules', rule.id), onClose())}>
            <IconTrash size={16} /> O'chirish
          </Button>
        )}
      </div>
    </Card>
  )
}
