import { useEffect, useState } from 'react'
import { useStore } from './store.js'
import Shell from './components/Shell.jsx'
import Cases from './components/Cases.jsx'
import CaseLayout, { TABS } from './components/CaseLayout.jsx'
import Overview from './components/Overview.jsx'
import Interview from './components/Interview.jsx'
import Runbook from './components/Runbook.jsx'
import Access from './components/Access.jsx'
import Audit from './components/Audit.jsx'

const VIEWS = { overview: Overview, interview: Interview, runbook: Runbook, access: Access, audit: Audit }

function useHash() {
  const [h, setH] = useState(window.location.hash)
  useEffect(() => { const f = () => { setH(window.location.hash); window.scrollTo(0, 0) }; window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])
  return h
}

export default function App() {
  const store = useStore(), hash = useHash()
  const m = hash.match(/^#\/case\/([^/]+)(?:\/(\w+))?/)
  if (m) {
    const c = store.cases[m[1]], tab = TABS.some(([k]) => k === m[2]) ? m[2] : 'overview'
    if (!c) return <Shell><div className="card"><h3>Case not found</h3><p className="mute">This exit case is not saved in this browser.</p><p style={{ marginTop: 10 }}><a className="btn" href="#/">Back to exit cases</a></p></div></Shell>
    const View = VIEWS[tab]
    return <CaseLayout c={c} tab={tab} store={store}><View c={c} store={store} /></CaseLayout>
  }
  return <Shell error={store.error}><Cases store={store} /></Shell>
}
