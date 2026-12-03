import { IconAlertTriangle, IconBox, IconBuildingWarehouse, IconCalculator, IconDeviceDesktop, IconPlus, IconTrendingDown } from '@tabler/icons-react'
import { fmtMoney, fmtQty } from '../core/engine'
import { useStore } from '../store'
import { Button, Card, Empty, Kpi, PageHeader, Pill, TableWrap, fmtDate, go, rowLink, table, td, th } from '../ui'
import { DocTable } from './Documents'

export function AssetsPage() {
  const { ledger } = useStore()
  const assets = [...ledger.assets.values()]
  const cost = assets.reduce((s, a) => s + a.cost, 0)
  const dep = assets.reduce((s, a) => s + a.depreciation, 0)
  return (
    <>
      <PageHeader
        title="Asosiy vositalar"
        sub="Kirim, amortizatsiya va qoldiq qiymat"
        actions={
          <>
            <Button onClick={() => go('/yangi/monthClose')}>Oyni yopish</Button>
            <Button variant="primary" onClick={() => go('/yangi/assetIn')}>
              <IconPlus size={16} /> AV kirimi
            </Button>
          </>
        }
      />
      <div className="mb-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Asosiy vositalar" value={`${assets.length} ta`} icon={<IconDeviceDesktop size={18} />} />
        <Kpi label="Boshlang'ich qiymat" value={fmtMoney(cost)} icon={<IconCalculator size={18} />} tone="violet" foot="0100 hisobvarag'i" />
        <Kpi label="Jamg'arilgan eskirish" value={fmtMoney(dep)} icon={<IconTrendingDown size={18} />} tone="warn" foot="0200 hisobvarag'i" />
        <Kpi label="Qoldiq qiymat" value={fmtMoney(cost - dep)} icon={<IconBox size={18} />} tone="ok" />
      </div>
      <Card title="Asosiy vositalar ro'yxati" className="mb-5">
        {assets.length === 0 ? (
          <Empty title="Asosiy vosita yo'q" text="Kompyuter, mebel, avtomobil kabi uzoq muddatli mulkni AV kirimi hujjati bilan kiriting." />
        ) : (
          <TableWrap min={760}>
            <table className={table}>
              <thead>
                <tr>
                  <th className={th}>Nomi</th>
                  <th className={th}>Qabul sanasi</th>
                  <th className={`${th} text-right`}>Muddati</th>
                  <th className={`${th} text-right`}>Boshlang'ich qiymat</th>
                  <th className={`${th} text-right`}>Eskirish</th>
                  <th className={`${th} text-right`}>Qoldiq qiymat</th>
                </tr>
              </thead>
              <tbody>
                {assets.map((a) => (
                  <tr key={a.docId} className={rowLink} onClick={() => go(`/hujjat/${a.docId}`)}>
                    <td className={`${td} font-medium`}>{a.name}</td>
                    <td className={td}>{fmtDate(a.since)}</td>
                    <td className={`${td} num`}>{a.lifeMonths} oy</td>
                    <td className={`${td} num`}>{fmtMoney(a.cost)}</td>
                    <td className={`${td} num`}>{fmtMoney(a.depreciation)}</td>
                    <td className={`${td} num font-medium`}>{fmtMoney(a.cost - a.depreciation)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Card>
      <DocTable types={['assetIn', 'monthClose']} title="AV kirimi va oyni yopish hujjatlari" />
    </>
  )
}

const LOW_STOCK = 5

export function WarehousePage() {
  const { state, ledger } = useStore()
  const goods = state.items.filter((i) => i.kind === 'goods')
  const value = goods.reduce((s, i) => s + (ledger.stock.get(i.id)?.value ?? 0), 0)
  const low = goods.filter((i) => (ledger.stock.get(i.id)?.qty ?? 0) <= LOW_STOCK)
  return (
    <>
      <PageHeader
        title="Ombor"
        sub="Tovar qoldiqlari AVECO (o'rtacha tannarx) usulida"
        actions={
          <>
            <Button onClick={() => go('/yangi/stockIn')}>Ortiqcha kirim</Button>
            <Button onClick={() => go('/yangi/writeOff')}>Hisobdan chiqarish</Button>
            <Button variant="primary" onClick={() => go('/yangi/purchase')}>
              <IconPlus size={16} /> Kirim
            </Button>
          </>
        }
      />
      <div className="mb-5 grid grid-cols-2 gap-4 xl:grid-cols-3">
        <Kpi label="Tovar turlari" value={`${goods.length} ta`} icon={<IconBox size={18} />} />
        <Kpi label="Ombor qiymati" value={fmtMoney(value)} icon={<IconBuildingWarehouse size={18} />} tone="violet" foot="2900 hisobvarag'i" />
        <Kpi label="Kam qolgan" value={`${low.length} ta`} icon={<IconAlertTriangle size={18} />} tone={low.length ? 'warn' : 'ok'} foot={`${LOW_STOCK} birlik va undan kam`} />
      </div>
      <Card title="Ombor qoldiqlari" className="mb-5">
        {goods.length === 0 ? (
          <Empty title="Tovar yo'q" text="Ma'lumotnomalarda tovar qo'shing va kirim hujjatini o'tkazing." />
        ) : (
          <TableWrap min={640}>
            <table className={table}>
              <thead>
                <tr>
                  <th className={th}>Tovar</th>
                  <th className={`${th} text-right`}>Qoldiq</th>
                  <th className={`${th} text-right`}>O'rtacha tannarx</th>
                  <th className={`${th} text-right`}>Summa</th>
                  <th className={th}>Holati</th>
                </tr>
              </thead>
              <tbody>
                {goods.map((i) => {
                  const s = ledger.stock.get(i.id) ?? { qty: 0, value: 0 }
                  return (
                    <tr key={i.id}>
                      <td className={`${td} font-medium`}>{i.name}</td>
                      <td className={`${td} num ${s.qty < 0 ? 'text-[var(--bad)]' : ''}`}>
                        {fmtQty(s.qty)} {i.unit}
                      </td>
                      <td className={`${td} num`}>{s.qty > 0 ? fmtMoney(Math.round(s.value / s.qty)) : '—'}</td>
                      <td className={`${td} num`}>{fmtMoney(s.value)}</td>
                      <td className={td}>{s.qty < 0 ? <Pill tone="bad">Minus</Pill> : s.qty <= LOW_STOCK ? <Pill tone="warn">Kam qolgan</Pill> : <Pill tone="ok">Yetarli</Pill>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Card>
      <DocTable types={['purchase', 'writeOff', 'stockIn']} title="Ombor hujjatlari" />
    </>
  )
}
