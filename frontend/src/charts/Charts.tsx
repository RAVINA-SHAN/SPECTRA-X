import { createContext, useContext, useState, type ReactNode } from 'react'
import { Bar, BarChart, Brush, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { MODS, SNRS, SPSS, type Packet } from '../services/api'

const COLORS = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)']
const tip = { contentStyle: { background: 'var(--field)', border: '1px solid var(--edge)', fontSize: 12 } }
const fmt = (v: unknown) => (typeof v === 'number' ? Number(v.toPrecision(4)) : String(v))

const Height = createContext(256)

function Panel({ title, empty, children }: { title: string; empty: boolean; children: React.ReactElement }) {
  const height = useContext(Height)
  return (
    <section className="panel">
      <h3 className="mb-2 text-sm font-semibold text-cyan-300">{title}</h3>
      {empty ? <p className="flex items-center justify-center text-sm text-slate-500" style={{ height }}>No data for this graph yet</p>
        : <ResponsiveContainer width="100%" height={height}>{children}</ResponsiveContainer>}
    </section>
  )
}

function Lines({ title, data, x, keys, brush, log }: {
  title: string; data: object[]; x: string; keys: string[]; brush?: boolean; log?: boolean
}): ReactNode {
  return (
    <Panel title={title} empty={!data.length}>
      <LineChart data={data}>
        <CartesianGrid stroke="var(--edge)" />
        <XAxis dataKey={x} stroke="#64748b" fontSize={11} />
        <YAxis stroke="#64748b" fontSize={11} scale={log ? 'log' : 'auto'} domain={['auto', 'auto']} allowDataOverflow={log} />
        <Tooltip {...tip} formatter={fmt} />
        <Legend />
        {keys.map((k, i) => <Line key={k} dataKey={k} stroke={COLORS[i]} connectNulls isAnimationActive={false} dot={data.length < 60} />)}
        {brush && <Brush dataKey={x} height={18} stroke="#3b82f6" fill="var(--field)" />}
      </LineChart>
    </Panel>
  )
}

const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null)

/** One row per SNR; each series is the mean of `value` over the packets that match it. */
function bySnr(p: Packet[], series: Record<string, (q: Packet) => boolean>, value: (q: Packet) => number | null) {
  return SNRS.map((snr) => {
    const row: Record<string, number | null> = { snr }
    for (const [name, match] of Object.entries(series)) {
      row[name] = mean(p.filter((q) => q.snr_db === snr && match(q)).map(value).filter((v): v is number => v !== null))
    }
    return row
  }).filter((r) => Object.keys(series).some((k) => r[k] !== null))
}

const modSeries = Object.fromEntries(MODS.map((m) => [m, (q: Packet) => q.modulation === m]))
const spsSeries = Object.fromEntries(SPSS.map((s) => [`SPS ${s}`, (q: Packet) => q.sps === s]))

export default function Charts({ packets }: { packets: Packet[] }) {
  const [tab, setTab] = useState('All graphs')
  const history = packets.slice(-500).map((p) => ({
    n: p.id, Reference: p.reference_ebn0_db, Estimated: p.estimated_ebn0_db,
    Signal: p.signal_power, Noise: p.noise_power,
  }))
  const errors = (series: Record<string, (q: Packet) => boolean>) => bySnr(packets, series, (q) => Math.abs(q.estimation_error_db))
  // A BER of zero cannot be drawn on a log axis, so it is left out of this plot only.
  const ber = bySnr(packets, modSeries, (q) => (q.ber ? q.ber : null))
    .filter((r) => MODS.some((m) => r[m] !== null))
  const graphs: [string, ReactNode][] = [
    ['Ref vs estimated', <Lines title="Reference vs estimated Eb/N0 (dB), by packet" data={history} x="n" keys={['Reference', 'Estimated']} brush />],
    ['Eb/N0 vs SNR', <Lines title="Mean estimated Eb/N0 (dB) vs SNR (dB)" data={bySnr(packets, modSeries, (q) => q.estimated_ebn0_db)} x="snr" keys={MODS} />],
    ['Estimation error', <Lines title="Mean estimation error (dB) vs SNR (dB)" data={bySnr(packets, modSeries, (q) => q.estimation_error_db)} x="snr" keys={MODS} />],
    ['BER', <Lines title="BER (log) vs SNR (dB); zero BER not drawn" data={ber} x="snr" keys={MODS} log />],
    ['Modulation', <Bars title="Mean absolute error (dB): modulation comparison" data={errors(modSeries)} keys={MODS} />],
    ['SPS 8 vs 10', <Bars title="Mean absolute error (dB): SPS 8 vs SPS 10" data={errors(spsSeries)} keys={Object.keys(spsSeries)} />],
    ['Signal vs noise', <Lines title="Signal power vs noise power" data={history.filter((h) => h.Signal !== null || h.Noise !== null)} x="n" keys={['Signal', 'Noise']} brush />],
    ['Live history', <Lines title="Live telemetry history: estimated Eb/N0 (dB)" data={history} x="n" keys={['Estimated']} brush />],
  ]
  const open = graphs.find(([name]) => name === tab)
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="tablist">
        {['All graphs', ...graphs.map(([name]) => name)].map((name, i) => (
          <button key={name} role="tab" aria-selected={name === tab} onClick={() => setTab(name)}
            className={`ctl font-semibold ${name === tab ? 'border-cyan-400 text-cyan-300' : ''}`}>{i ? `${i}. ` : ''}{name}</button>
        ))}
      </div>
      {open ? <Height.Provider value={420}>{open[1]}</Height.Provider>
        : <div className="grid gap-4 xl:grid-cols-2">{graphs.map(([name, graph]) => <div key={name}>{graph}</div>)}</div>}
    </div>
  )
}

export function Bars({ title, data, keys, x = 'snr' }: { title: string; data: object[]; keys: string[]; x?: string }) {
  return (
    <Panel title={title} empty={!data.length}>
      <BarChart data={data}>
        <CartesianGrid stroke="var(--edge)" />
        <XAxis dataKey={x} stroke="#64748b" fontSize={11} />
        <YAxis stroke="#64748b" fontSize={11} />
        <Tooltip {...tip} formatter={fmt} cursor={{ fill: 'var(--edge)', opacity: 0.4 }} />
        <Legend />
        {keys.map((k, i) => <Bar key={k} dataKey={k} fill={COLORS[i]} isAnimationActive={false} />)}
      </BarChart>
    </Panel>
  )
}
