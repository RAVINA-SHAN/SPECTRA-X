import { useEffect, useState } from 'react'
import type { Packet } from '../services/api'

export default function Sidebar({ pages, page, setPage, packets }: {
  pages: string[]; page: string; setPage: (p: string) => void; packets: Packet[]
}) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t) }, [])
  const last = packets[packets.length - 1]
  const live = !!last && now - Date.parse(last.received_at) < 3000
  const rows: [string, string][] = last ? [
    ['Modulation', last.modulation],
    ['SPS / SNR', `${last.sps} / ${last.snr_db} dB`],
    ['Estimated Eb/N0', `${last.estimated_ebn0_db.toFixed(2)} dB`],
    ['Error', `${last.estimation_error_db.toFixed(2)} dB`],
    ['Packets', String(packets.filter((p) => p.experiment_id === last.experiment_id).length)],
  ] : []
  return (
    <aside className="w-40 shrink-0 space-y-3 md:w-60">
      <nav className="panel !p-1.5">
        {pages.map((p) => (
          <button key={p} onClick={() => setPage(p)} aria-current={p === page ? 'page' : undefined}
            className={`block w-full rounded border-l-2 px-3 py-2 text-left text-sm ${p === page ? 'border-cyan-400 bg-cyan-400/10 font-semibold text-cyan-300' : 'border-transparent text-slate-400 hover:bg-cyan-400/5'}`}>{p}</button>
        ))}
      </nav>
      <section className="panel text-sm">
        <p className={`font-bold ${live ? 'text-emerald-400' : 'text-amber-400'}`}>{live ? '● LIVE' : last ? '■ STOPPED' : 'No packets yet'}</p>
        {last && <p className="my-1 break-all text-xs text-slate-300">{last.experiment_id}</p>}
        {rows.map(([k, v]) => <p key={k} className="mt-2 text-xs text-slate-400">{k}<span className="block font-mono text-base">{v}</span></p>)}
      </section>
    </aside>
  )
}
