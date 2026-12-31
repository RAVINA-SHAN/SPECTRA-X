import { useCallback, useEffect, useRef, useState } from 'react'

export type Source = 'simulation' | 'hardware' | 'demo'
export interface Packet {
  id: number; timestamp: string; experiment_id: string; sequence_number: number; data_source: Source
  modulation: string; sps: number; snr_db: number; reference_ebn0_db: number; estimated_ebn0_db: number
  estimation_error_db: number; ber: number | null; signal_power: number | null; noise_power: number | null
  status: string; warnings: string[]; received_at: string
}
export interface Experiment {
  experiment_id: string; modulation: string; sps: number; snr_db: number; state: string
  expected_packets: number; received: number
}
export const MODS = ['BPSK', 'QPSK', 'PCMFM']
export const SPSS = [8, 10]
export const SNRS = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20]
export const API = import.meta.env?.VITE_API_URL ?? ''

export async function getJson<T>(path: string): Promise<T> {
  const r = await fetch(API + path)
  if (!r.ok) throw new Error(`${r.status} ${r.statusText}`)
  return r.json()
}

const MAX = 5000

/** History over REST plus live packets over WebSocket, reconnecting with backoff. */
export function useTelemetry(source: Source) {
  const [packets, setPackets] = useState<Packet[]>([])
  const [total, setTotal] = useState(0)
  const [socket, setSocket] = useState(false)
  const [server, setServer] = useState(false)
  const seen = useRef(new Set<number>())

  const load = useCallback(async () => {
    const h = await getJson<{ total: number; items: Packet[] }>(`/api/telemetry?source=${source}&limit=${MAX}`)
    seen.current = new Set(h.items.map((p) => p.id))
    setPackets(h.items); setTotal(h.total)
  }, [source])

  useEffect(() => {
    let ws: WebSocket, retry: number, delay = 1000, closed = false
    setPackets([]); setTotal(0); seen.current = new Set()
    const connect = () => {
      const base = (API || location.origin).replace(/^http/, 'ws')
      ws = new WebSocket(`${base}/ws/telemetry`)
      ws.onopen = () => { setSocket(true); delay = 1000; load().catch(() => {}) }
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data)
        if (m.type !== 'packet' || m.data.data_source !== source || seen.current.has(m.data.id)) return
        seen.current.add(m.data.id)
        setPackets((old) => [...old.slice(-(MAX - 1)), m.data]); setTotal((t) => t + 1)
      }
      ws.onclose = () => {
        setSocket(false)
        if (!closed) { retry = window.setTimeout(connect, delay); delay = Math.min(delay * 2, 15000) }
      }
    }
    connect()
    const health = () => getJson('/api/health').then(() => setServer(true), () => setServer(false))
    health()
    const timer = window.setInterval(() => { health(); if (ws.readyState === 1) ws.send('ping') }, 10000)
    return () => { closed = true; clearTimeout(retry); clearInterval(timer); ws.close() }
  }, [source, load])

  return { packets, total, socket, server }
}
