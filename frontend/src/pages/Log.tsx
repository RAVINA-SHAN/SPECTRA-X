import { useEffect, useState } from 'react'
import { getJson, type Packet } from '../services/api'

const COLS = [['id', 'Packet'], ['timestamp', 'Timestamp'], ['experiment_id', 'Experiment'], ['modulation', 'Modulation'], ['sps', 'SPS'],
  ['snr_db', 'SNR'], ['reference_ebn0_db', 'Ref Eb/N0'], ['estimated_ebn0_db', 'Est Eb/N0'], ['estimation_error_db', 'Error'], ['status', 'Status']] as const

export default function Log({ packets }: { packets: Packet[] }) {
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<{ key: keyof Packet; dir: number }>({ key: 'id', dir: -1 })
  const [rejected, setRejected] = useState<{ id: number; received_at: string; reason: string }[]>([])
  useEffect(() => {
    const load = () => getJson<typeof rejected>('/api/rejections').then(setRejected, () => {})
    load(); const t = setInterval(load, 5000); return () => clearInterval(t)
  }, [])
  // Every space-separated term must match some column, so "QPSK 10" narrows the list.
  const terms = search.toLowerCase().split(/\s+/).filter(Boolean)
  const rows = packets
    .filter((p) => { const text = COLS.map(([k]) => String(p[k])).join(' ').toLowerCase(); return terms.every((t) => text.includes(t)) })
    .sort((a, b) => (a[sort.key]! > b[sort.key]! ? sort.dir : a[sort.key]! < b[sort.key]! ? -sort.dir : 0))

  function exportCsv() {
    const quote = (v: unknown) => { const s = String(v); return `"${(/^[=+@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"` }
    const text = [COLS.map(([, label]) => label), ...rows.map((p) => COLS.map(([k]) => p[k]))].map((r) => r.map(quote).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }))
    a.download = 'spectra_x_log.csv'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="space-y-4">
      <section className="panel overflow-x-auto">
        <div className="mb-2 flex gap-2">
          <input className="ctl w-72" placeholder="Search, e.g. QPSK EXP001" value={search} onChange={(e) => setSearch(e.target.value)} />
          <button className="ctl" onClick={exportCsv}>Export shown rows as CSV</button>
          <span className="self-center text-xs text-slate-500">{rows.length} rows; first 500 shown</span>
        </div>
        <table><thead><tr>{COLS.map(([k, label]) => <th key={k}><button onClick={() => setSort({ key: k, dir: sort.key === k ? -sort.dir : 1 })}>{label}{sort.key === k ? (sort.dir > 0 ? ' ▲' : ' ▼') : ''}</button></th>)}</tr></thead>
          <tbody>{rows.slice(0, 500).map((p) => <tr key={p.id} title={p.warnings.join('; ')} className={p.warnings.length ? 'text-orange-300' : ''}>{COLS.map(([k]) => <td key={k}>{typeof p[k] === 'number' && k !== 'id' && k !== 'sps' ? (p[k] as number).toFixed(2) : String(p[k])}</td>)}</tr>)}</tbody></table>
      </section>
      <section className="panel">
        <h3 className="mb-2 text-sm font-semibold text-red-400">Rejected packets (latest 50)</h3>
        {rejected.length ? <ul className="text-xs">{rejected.map((r) => <li key={r.id}>{r.received_at}: {r.reason}</li>)}</ul> : <p className="text-xs text-slate-500">None</p>}
      </section>
    </div>
  )
}
