import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Packet } from '../services/api'

const tip = { contentStyle: { background: 'var(--field)', border: '1px solid var(--edge)', fontSize: 12 } }
type Key = 'estimated_ebn0_db' | 'estimation_error_db' | 'signal_power' | 'noise_power' | 'ber'

function Gauge({ title, value, max, unit }: { title: string; value: number | null; max: number; unit: string }) {
  const part = value === null ? 0 : Math.min(Math.abs(value) / max, 1)
  const arc = 'M 30 125 A 70 70 0 1 1 150 125'
  return (
    <section className="panel text-center">
      <h3 className="text-xs font-semibold text-slate-400">{title}</h3>
      <svg viewBox="0 0 180 145" className="mx-auto w-full max-w-60">
        <path d={arc} fill="none" stroke="var(--edge)" strokeWidth="14" pathLength="100" />
        <path d={arc} fill="none" stroke="var(--c1)" strokeWidth="14" pathLength="100" strokeDasharray={`${part * 100} 100`} />
        <text x="90" y="95" textAnchor="middle" fill="var(--fg)" fontSize="28">{value === null ? '—' : value.toFixed(2)}</text>
        <text x="90" y="115" textAnchor="middle" fill="var(--fg)" fontSize="11" opacity="0.6">{unit}</text>
        <text x="30" y="142" textAnchor="middle" fill="var(--fg)" fontSize="9" opacity="0.6">0</text>
        <text x="150" y="142" textAnchor="middle" fill="var(--fg)" fontSize="9" opacity="0.6">{max}</text>
      </svg>
    </section>
  )
}

function Trace({ data, k, label, color, height = 80 }: { data: Packet[]; k: Key; label: string; color: string; height?: number }) {
  const measured = data.some((p) => p[k] !== null)
  return (
    <div>
      <p className="text-[11px]" style={{ color }}>{label}{measured ? '' : ': not measured'}</p>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} syncId="scope" margin={{ top: 4, right: 6, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--edge)" />
          <XAxis dataKey="id" hide />
          <YAxis fontSize={10} width={46} stroke="#64748b" domain={['auto', 'auto']} tickFormatter={(v) => Number(v.toPrecision(3)).toString()} />
          <Tooltip {...tip} />
          <Line dataKey={k} name={label} stroke={color} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export default function Scope({ packets }: { packets: Packet[] }) {
  const data = packets.slice(-200)
  const last = data[data.length - 1]
  return (
    <div className="grid gap-2 xl:grid-cols-4">
      <section className="panel xl:row-span-2">
        <h3 className="text-center text-xs font-semibold text-slate-400">Signal traces</h3>
        <Trace data={data} k="estimated_ebn0_db" label="Estimated Eb/N0 (dB)" color="var(--c1)" />
        <Trace data={data} k="estimation_error_db" label="Error (dB)" color="var(--c2)" />
        <Trace data={data} k="signal_power" label="Signal power" color="var(--c3)" />
        <Trace data={data} k="noise_power" label="Noise power" color="var(--c4)" />
        <Trace data={data} k="ber" label="BER" color="var(--c1)" />
      </section>
      <Gauge title="Estimated Eb/N0" value={last?.estimated_ebn0_db ?? null} max={35} unit="dB" />
      <Gauge title="Absolute error" value={last ? Math.abs(last.estimation_error_db) : null} max={3} unit="dB" />
      <section className="panel">
        <h3 className="text-center text-xs font-semibold text-slate-400">Latest packet</h3>
        {last ? (
          <table><tbody>
            {[['Modulation', last.modulation], ['SPS', last.sps], ['SNR (dB)', last.snr_db], ['Reference Eb/N0 (dB)', last.reference_ebn0_db.toFixed(2)], ['Packets shown', data.length]].map(([k, v]) => <tr key={k}><td>{k}</td><td className="font-mono">{v}</td></tr>)}
          </tbody></table>
        ) : <p className="py-10 text-center text-sm text-slate-500">Awaiting telemetry</p>}
      </section>
      <section className="panel xl:col-span-3">
        <h3 className="text-center text-xs font-semibold text-slate-400">Reference vs estimated Eb/N0 (dB), by packet</h3>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={data} syncId="scope">
            <CartesianGrid stroke="var(--edge)" />
            <XAxis dataKey="id" fontSize={10} stroke="#64748b" />
            <YAxis fontSize={10} width={46} stroke="#64748b" domain={['auto', 'auto']} tickFormatter={(v) => Number(v.toPrecision(3)).toString()} />
            <Tooltip {...tip} />
            <Area dataKey="estimated_ebn0_db" name="Estimated" stroke="var(--c1)" fill="var(--c1)" fillOpacity={0.2} isAnimationActive={false} />
            <Area dataKey="reference_ebn0_db" name="Reference" stroke="var(--c4)" fill="none" isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </section>
    </div>
  )
}
