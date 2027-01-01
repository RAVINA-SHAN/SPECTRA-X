import { useEffect, useState } from 'react'
import type { Source } from '../services/api'

const Dot = ({ ok, label }: { ok: boolean; label: string }) => (
  <span className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs" style={{ borderColor: 'var(--edge)', background: 'var(--field)' }}><span className={`h-2 w-2 rounded-full ${ok ? 'bg-green-400' : 'bg-red-500'}`} />{label}</span>
)

export default function Header({ socket, server, source, setSource }: { socket: boolean; server: boolean; source: Source; setSource: (s: Source) => void }) {
  const [time, setTime] = useState(new Date())
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('theme') || 'teal' } catch { return 'teal' } })
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('theme', theme) } catch { /* storage unavailable */ }
  }, [theme])
  useEffect(() => { const t = setInterval(() => setTime(new Date()), 1000); return () => clearInterval(t) }, [])
  return (
    <header className="panel flex flex-wrap items-center gap-4">
      <svg width="38" height="38" viewBox="0 0 38 38" aria-hidden="true"><circle cx="19" cy="19" r="17" fill="none" stroke="#3b82f6" strokeWidth="2" />
        <path d="M5 19h6l4-10 8 20 4-10h6" fill="none" stroke="#22d3ee" strokeWidth="2.5" /></svg>
      <div className="mr-auto"><h1 className="text-xl font-bold tracking-widest text-cyan-300">SPECTRA-X</h1>
        <p className="text-xs text-slate-400">Intelligent Signal Quality Monitoring and Eb/N0 Estimation System</p></div>
      <Dot ok={socket && server} label={socket && server ? 'System online' : 'System degraded'} />
      <Dot ok={socket} label={socket ? 'Telemetry link up' : 'Reconnecting'} />
      <Dot ok={server} label={server ? 'Backend up' : 'Backend unreachable'} />
      <span className="font-mono text-xs">{time.toLocaleString()}</span>
      <select className="ctl" value={source} onChange={(e) => setSource(e.target.value as Source)} aria-label="Data source">
        <option value="simulation">Simulation data</option><option value="hardware">Hardware data</option><option value="demo">Demo data</option>
      </select>
      <select className="ctl" value={theme} onChange={(e) => setTheme(e.target.value)} aria-label="Theme">
        <option value="teal">Teal scope theme</option><option value="navy">Navy theme</option><option value="black">Black theme</option>
        <option value="radar">Radar green theme</option><option value="light">Light theme</option>
      </select>
      <a className="text-xs text-cyan-400 underline" href="https://github.com/RAVINA-SHAN/SPECTRA-X" target="_blank" rel="noreferrer">GitHub</a>
    </header>
  )
}
