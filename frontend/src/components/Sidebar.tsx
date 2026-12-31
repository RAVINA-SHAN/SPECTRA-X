import { useEffect, useState } from 'react'
import type { Packet } from '../services/api'

const COLORS = ['var(--color-cyan-300)', 'var(--color-violet-300)', 'var(--color-amber-300)', 'var(--color-emerald-300)', 'var(--color-sky-300)']

export default function Sidebar({ pages, page, setPage, packets }: {
  pages: string[]; page: string; setPage: (p: string) => void; packets: Packet[]
}) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t) }, [])
  const last = packets[packets.length - 1]
  const live = !!last && now - Date.parse(last.received_at) < 3000
  const rows: [string, string, string][] = last ? [
    ['Modulation', last.modulation, 'text-violet-300'],
    ['SPS / SNR', `${last.sps} / ${last.snr_db} dB`, 'text-cyan-300'],
    ['Estimated Eb/N0', `${last.estimated_ebn0_db.toFixed(2)} dB`, 'text-emerald-300'],
    ['Error', `${last.estimation_error_db.toFixed(2)} dB`, 'text-amber-300'],
    ['Packets', String(packets.filter((p) => p.experiment_id === last.experiment_id).length), 'text-sky-300'],
  ] : []
  return (
    <aside className="w-40 shrink-0 space-y-3 md:w-60">
      <nav className="space-y-2">
        {pages.map((p, i) => (
          <button key={p} onClick={() => setPage(p)} className="block w-full rounded-md border-l-4 px-3 py-2 text-left text-sm font-semibold"
            style={{ borderColor: COLORS[i], color: p === page ? 'var(--bg)' : COLORS[i], background: p === page ? COLORS[i] : `color-mix(in srgb, ${COLORS[i]} 14%, transparent)` }}>{p}</button>
        ))}
      </nav>
      <section className="panel text-sm" style={{ borderColor: live ? '#34d399' : '#f59e0b' }}>
        <p className={`font-bold ${live ? 'text-emerald-400' : 'text-amber-400'}`}>{live ? '● LIVE' : last ? '■ STOPPED' : 'No packets yet'}</p>
        {last && <p className="my-1 break-all text-xs text-slate-300">{last.experiment_id}</p>}
        {rows.map(([k, v, c]) => <p key={k} className="mt-2 text-xs text-slate-400">{k}<span className={`block font-mono text-base ${c}`}>{v}</span></p>)}
      </section>
    </aside>
  )
}
