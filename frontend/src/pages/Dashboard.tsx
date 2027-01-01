import { useEffect, useState } from 'react'
import Charts from '../charts/Charts'
import { MODS, SPSS, type Packet } from '../services/api'

// Card index ranges in display order.
const GROUPS: [string, number, number][] = [['Signal configuration', 0, 4], ['Estimation result', 4, 7], ['Link measurements', 7, 10]]
const num = (v: number | null | undefined, d = 2) => (v === null || v === undefined ? '—' : v.toFixed(d))

export default function Dashboard({ packets, total }: { packets: Packet[]; total: number }) {
  const [mod, setMod] = useState('')
  const [sps, setSps] = useState('')
  const last = packets[packets.length - 1]
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t) }, [])
  const age = last ? Math.max(0, (now - Date.parse(last.received_at)) / 1000) : null
  const live = age !== null && age < 3
  const cards: [string, string, string][] = [
    ['Modulation', last?.modulation ?? '—', 'configured'],
    ['Samples / symbol', last ? String(last.sps) : '—', 'configured'],
    ['SNR (dB)', num(last?.snr_db), 'reference'],
    ['Reference Eb/N0 (dB)', num(last?.reference_ebn0_db), 'reference'],
    ['Estimated Eb/N0 (dB)', num(last?.estimated_ebn0_db), 'measured'],
    ['Estimation error (dB)', num(last?.estimation_error_db), 'calculated'],
    ['BER', last?.ber == null ? '—' : last.ber.toExponential(2), 'measured'],
    ['Signal power', num(last?.signal_power, 4), 'measured'],
    ['Noise power', num(last?.noise_power, 4), 'measured'],
    ['Packets stored', String(total), 'calculated'],
  ]
  const err = last ? Math.abs(last.estimation_error_db) : 0
  const filtered = packets.filter((p) => (!mod || p.modulation === mod) && (!sps || p.sps === Number(sps)))
  return (
    <div className="space-y-4">
      <p className={`text-sm font-semibold ${live ? 'text-green-400' : 'text-orange-400'}`}>
        {age === null ? 'No packets yet' : live ? '● LIVE' : `Stalled: last packet ${Math.round(age)} s ago`}
      </p>
      <div className="grid gap-3 2xl:grid-cols-[4fr_3fr_3fr]">
        {GROUPS.map(([title, from, to]) => (
          <section key={title} className="panel">
            <h3 className="mb-2 font-semibold">{title}</h3>
            <div className="flex flex-wrap gap-px overflow-hidden rounded" style={{ background: 'var(--edge)' }}>
              {cards.slice(from, to).map(([label, value, kind]) => (
                <div key={label} className="flex-1 basis-36 p-3" style={{ background: 'var(--field)' }}>
                  <p className="text-xs text-slate-400">{label}</p>
                  <p className={`my-1 font-mono text-2xl ${label.startsWith('Estimation') && last
                    ? err <= 0.5 ? 'text-green-400' : err <= 1.5 ? 'text-orange-400' : 'text-red-400' : ''}`}>{value}</p>
                  <p className="text-[10px] uppercase tracking-widest text-slate-500">{kind}</p>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
      {last?.warnings.length ? <p className="panel text-sm text-orange-400">Latest packet: {last.warnings.join('; ')}</p> : null}
      <div className="flex gap-2">
        <select className="ctl" value={mod} onChange={(e) => setMod(e.target.value)} aria-label="Filter modulation">
          <option value="">All modulations</option>{MODS.map((m) => <option key={m}>{m}</option>)}
        </select>
        <select className="ctl" value={sps} onChange={(e) => setSps(e.target.value)} aria-label="Filter SPS">
          <option value="">All SPS</option>{SPSS.map((s) => <option key={s} value={s}>SPS {s}</option>)}
        </select>
        <span className="self-center text-xs text-slate-500">Graphs use the latest {packets.length} packets</span>
      </div>
      <Charts packets={filtered} />
    </div>
  )
}
