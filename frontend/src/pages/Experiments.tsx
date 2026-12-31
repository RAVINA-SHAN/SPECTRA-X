import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { API, getJson, MODS, SNRS, SPSS, type Experiment, type Packet, type Source } from '../services/api'

const MOD_COLOR: Record<string, string> = { BPSK: 'text-cyan-300', QPSK: 'text-violet-300', PCMFM: 'text-amber-300' }
const STATE: Record<string, string> = {
  completed: 'bg-green-900 text-green-300', running: 'bg-cyan-400 text-black font-bold',
  pending: 'bg-slate-800 text-slate-300', error: 'bg-red-900 text-red-300',
}

export default function Experiments({ source, packets }: { source: Source; packets: Packet[] }) {
  const [list, setList] = useState<Experiment[]>([])
  const [form, setForm] = useState({ experiment_id: '', modulation: 'BPSK', sps: 8, snr_db: 10, expected_packets: 1 })
  const [key, setKey] = useState('')
  const [message, setMessage] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const load = useCallback(() => { getJson<Experiment[]>(`/api/experiments?source=${source}`).then(setList, (e) => setMessage(String(e))) }, [source])
  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t) }, [load, packets[packets.length - 1]?.id])

  async function start(e: FormEvent) {
    e.preventDefault()
    const r = await fetch(`${API}/api/experiments`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-API-Key': key },
      body: JSON.stringify({ ...form, data_source: source }),
    })
    setMessage(r.ok ? `Registered. Now run it from MATLAB with experiment_id ${form.experiment_id}.` : (await r.json()).detail?.toString())
    load()
  }

  const cell = (m: string, s: number, snr: number) => {
    const found = list.filter((e) => e.modulation === m && e.sps === s && e.snr_db === snr)
    return ['completed', 'running', 'error', 'pending'].find((st) => found.some((e) => e.state === st))
  }
  const done = MODS.flatMap((m) => SPSS.flatMap((s) => SNRS.map((n) => cell(m, s, n)))).filter((s) => s === 'completed').length

  return (
    <div className="space-y-4">
      <section className="panel overflow-x-auto">
        <h3 className="mb-2 text-sm font-semibold text-cyan-300">Test matrix: {done} of 60 completed</h3>
        <table><thead><tr><th>Modulation / SPS</th>{SNRS.map((n) => <th key={n}>{n} dB</th>)}</tr></thead>
          <tbody>{MODS.flatMap((m) => SPSS.map((s) => (
            <tr key={m + s}><td className={`font-semibold ${MOD_COLOR[m]}`}>{m} / {s}</td>{SNRS.map((n) => {
              const st = cell(m, s, n)
              return <td key={n}><span className={`rounded px-2 py-0.5 text-xs ${st ? STATE[st] : 'bg-slate-800/60 text-slate-500'}`}>{st ?? 'not run'}</span></td>
            })}</tr>)))}</tbody></table>
      </section>

      <form className="panel flex flex-wrap items-end gap-2" onSubmit={start}>
        <input className="ctl" required placeholder="Experiment ID" value={form.experiment_id} onChange={(e) => setForm({ ...form, experiment_id: e.target.value })} />
        <select className="ctl" value={form.modulation} onChange={(e) => setForm({ ...form, modulation: e.target.value })}>{MODS.map((m) => <option key={m}>{m}</option>)}</select>
        <select className="ctl" value={form.sps} onChange={(e) => setForm({ ...form, sps: +e.target.value })}>{SPSS.map((s) => <option key={s} value={s}>SPS {s}</option>)}</select>
        <select className="ctl" value={form.snr_db} onChange={(e) => setForm({ ...form, snr_db: +e.target.value })}>{SNRS.map((s) => <option key={s} value={s}>{s} dB</option>)}</select>
        <label className="text-xs">Expected packets <input className="ctl w-24" type="number" min={1} value={form.expected_packets} onChange={(e) => setForm({ ...form, expected_packets: +e.target.value })} /></label>
        <input className="ctl" type="password" placeholder="API key" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} />
        <button className="ctl bg-blue-700">Start experiment</button>
        <span className="text-xs text-orange-300">{message}</span>
      </form>

      <section className="panel overflow-x-auto">
        <div className="mb-2 flex gap-3 text-sm">
          <a className="ctl" href={`${API}/api/export.csv?source=${source}`}>Download CSV</a>
          <a className="ctl" href={`${API}/api/report?source=${source}`} target="_blank" rel="noreferrer">Open report (print to PDF)</a>
        </div>
        <table><thead><tr><th>Compare</th><th>Experiment</th><th>Settings</th><th>State</th><th>Progress</th><th>Mean error (dB)</th><th></th></tr></thead>
          <tbody>{list.map((e) => {
            const errs = packets.filter((p) => p.experiment_id === e.experiment_id).map((p) => p.estimation_error_db)
            const show = picked.includes(e.experiment_id)
            return (
              <tr key={e.experiment_id} className={show ? 'bg-blue-950' : ''}>
                <td><input type="checkbox" checked={show} aria-label={`Compare ${e.experiment_id}`} onChange={() => setPicked(show ? picked.filter((x) => x !== e.experiment_id) : [...picked, e.experiment_id])} /></td>
                <td>{e.experiment_id}</td><td>{e.modulation}, SPS {e.sps}, {e.snr_db} dB</td>
                <td><span className={`rounded px-2 py-0.5 text-xs ${STATE[e.state]}`}>{e.state}</span></td>
                <td><progress max={e.expected_packets} value={e.received} /> {e.received}/{e.expected_packets}</td>
                <td>{errs.length ? (errs.reduce((a, b) => a + b, 0) / errs.length).toFixed(3) : '—'}</td>
                <td><a className="text-cyan-400" href={`${API}/api/export.csv?source=${source}&experiment_id=${encodeURIComponent(e.experiment_id)}`}>CSV</a></td>
              </tr>)
          })}</tbody></table>
        {picked.length > 1 && (
          <table className="mt-4"><thead><tr><th>Selected</th><th>N</th><th>MAE</th><th>RMSE</th><th>Max |error|</th><th>Bias</th></tr></thead>
            <tbody>{picked.map((id) => {
              const e = packets.filter((p) => p.experiment_id === id).map((p) => p.estimation_error_db)
              const n = e.length || NaN
              return <tr key={id}><td>{id}</td><td>{e.length}</td><td>{(e.reduce((a, b) => a + Math.abs(b), 0) / n).toFixed(3)}</td>
                <td>{Math.sqrt(e.reduce((a, b) => a + b * b, 0) / n).toFixed(3)}</td><td>{e.length ? Math.max(...e.map(Math.abs)).toFixed(3) : '—'}</td>
                <td>{(e.reduce((a, b) => a + b, 0) / n).toFixed(3)}</td></tr>
            })}</tbody></table>)}
      </section>
    </div>
  )
}
