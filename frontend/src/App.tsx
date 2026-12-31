import { useState } from 'react'
import Header from './components/Header'
import Sidebar from './components/Sidebar'
import Compare from './pages/Compare'
import Dashboard from './pages/Dashboard'
import Experiments from './pages/Experiments'
import Log from './pages/Log'
import Scope from './pages/Scope'
import { useTelemetry, type Source } from './services/api'

const PAGES = ['Dashboard', 'Experiments', 'Comparison', 'Telemetry log', 'Scope view']

export default function App() {
  const [source, setSource] = useState<Source>('simulation')
  const [page, setPage] = useState(PAGES[4])
  const { packets, total, socket, server } = useTelemetry(source)
  return (
    <main className="mx-auto max-w-[1600px] space-y-4 p-4">
      <Header socket={socket} server={server} source={source} setSource={setSource} />
      {source === 'demo' && <p className="rounded bg-orange-500 p-2 text-center font-bold text-black">DEMO DATA: synthetic values for interface testing, not measurements</p>}
      <div className="flex items-start gap-4">
        <Sidebar pages={PAGES} page={page} setPage={setPage} packets={packets} />
        <div className="min-w-0 flex-1">
          {page === PAGES[4] && <Scope packets={packets} />}
          {page === PAGES[0] && <Dashboard packets={packets} total={total} />}
          {page === PAGES[1] && <Experiments source={source} packets={packets} />}
          {page === PAGES[2] && <Compare source={source} total={total} />}
          {page === PAGES[3] && <Log packets={packets} />}
        </div>
      </div>
    </main>
  )
}
