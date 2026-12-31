import { useEffect, useState } from 'react'
import { Bars } from '../charts/Charts'
import { getJson, type Source } from '../services/api'

interface Row { modulation?: string; sps?: number; snr_db?: number; count: number; mae: number; rmse: number; max_abs: number; bias: number }
interface Analysis { overall: Row; by_modulation: Row[]; by_sps: Row[]; by_snr: Row[]; by_combination: Row[] }

const KEYS = ['MAE', 'RMSE', 'Max', 'Bias']
const chart = (rows: Row[], name: (r: Row) => string) => rows.map((r) => ({ name: name(r), MAE: r.mae, RMSE: r.rmse, Max: r.max_abs, Bias: r.bias }))

function Table({ title, rows, name }: { title: string; rows: Row[]; name: (r: Row) => string }) {
  return (
    <section className="panel overflow-x-auto">
      <h3 className="mb-2 text-sm font-semibold text-cyan-300">{title} (dB)</h3>
      <table><thead><tr><th>Group</th><th>N</th>{KEYS.map((k) => <th key={k}>{k}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={name(r)}><td>{name(r)}</td><td>{r.count}</td><td>{r.mae.toFixed(3)}</td><td>{r.rmse.toFixed(3)}</td><td>{r.max_abs.toFixed(3)}</td><td>{r.bias.toFixed(3)}</td></tr>)}</tbody></table>
    </section>
  )
}

export default function Compare({ source, total }: { source: Source; total: number }) {
  const [data, setData] = useState<Analysis>()
  useEffect(() => { const t = setTimeout(() => getJson<Analysis>(`/api/analysis?source=${source}`).then(setData, () => setData(undefined)), 400); return () => clearTimeout(t) }, [source, total])
  if (!data?.overall.count) return <p className="panel text-slate-500">No packets to analyse yet.</p>
  const groups: [string, Row[], (r: Row) => string][] = [
    ['By modulation', data.by_modulation, (r) => r.modulation!],
    ['By samples per symbol', data.by_sps, (r) => `SPS ${r.sps}`],
    ['By SNR', data.by_snr, (r) => `${r.snr_db} dB`],
  ]
  return (
    <div className="space-y-4">
      <Table title="Overall" rows={[data.overall]} name={() => 'All packets'} />
      <div className="grid gap-4 xl:grid-cols-3">{groups.map(([t, rows, name]) => <Bars key={t} title={`${t} (dB)`} data={chart(rows, name)} keys={KEYS} x="name" />)}</div>
      <div className="grid gap-4 xl:grid-cols-3">{groups.map(([t, rows, name]) => <Table key={t} title={t} rows={rows} name={name} />)}</div>
      <Table title="All combinations" rows={data.by_combination} name={(r) => `${r.modulation} / SPS ${r.sps} / ${r.snr_db} dB`} />
    </div>
  )
}
