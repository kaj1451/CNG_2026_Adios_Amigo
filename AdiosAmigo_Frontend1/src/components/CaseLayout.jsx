import Shell from './Shell.jsx'
import { Pill, initials } from './ui.jsx'

export const TABS = [['overview', 'Overview'], ['interview', 'AI interview'], ['runbook', 'Runbook & handover'], ['access', 'Access & closure'], ['audit', 'Audit log']]

const TITLES = { overview: (n) => `Exit case: ${n}`, interview: () => 'AI knowledge interview', runbook: () => 'Verified runbook and successor handover', access: () => 'Access removal and exit closure', audit: () => 'Audit log' }

export default function CaseLayout({ c, tab, store, children }) {
  const exportCase = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(c, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = `exit-case-${c.id}.json`; a.click(); URL.revokeObjectURL(url)
  }
  return (
    <Shell crumb={c.name} error={store.error}>
      <div className="head">
        <h1>{TITLES[tab](c.name)}</h1>
        <div className="row"><button className="btn o" onClick={exportCase}>Export case</button><button className="btn" onClick={() => store.reminder(c.id)}>Send reminder</button></div>
      </div>
      <div className="tabs">{TABS.map(([k, l]) => <a key={k} href={`#/case/${c.id}/${k}`} className={k === tab ? 'on' : ''}>{l}</a>)}</div>
      {children}
    </Shell>
  )
}

export function PersonCard({ c, left, risk = 80 }) {
  return (
    <div className="card hero" style={{ marginBottom: 16 }}>
      <div className="row">
        <span className="av" style={{ width: 46, height: 46, fontSize: 16, background: 'var(--blue)' }}>{initials(c.name)}</span>
        <div><b style={{ fontSize: 16 }}>{c.name}</b> <Pill c="blue">{c.exitType}</Pill>
          <div className="mute small">{c.role}{c.team && ` · ${c.team}`}{c.manager && ` · Reports to ${c.manager}`} · {c.email}</div></div>
      </div>
      {left}
    </div>
  )
}
