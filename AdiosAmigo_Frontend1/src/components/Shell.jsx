import { initials } from './ui.jsx'
import { LIVE } from '../api.js'

// The surrounding HR system (a stand-in). AdiosAmigo is the app in the side nav.
export default function Shell({ children, crumb, error }) {
  return (
    <>
      <header className="top">
        <div className="logo">HR System<i>enterprise</i></div>
        <input className="search" placeholder="Search people, tasks, cases" aria-label="Search" />
        <div className="me"><span className={`pill ${LIVE ? 'p-green' : 'p-amber'}`}>{LIVE ? 'Live · Bedrock' : 'Demo mode'}</span><span>HR Business Partner</span><span className="av">{initials('HR Partner')}</span></div>
      </header>
      <div className="wrap">
        <nav className="nav">
          <div>Home</div><div>My Tasks</div><div>People</div><div>Pay</div><div>Time Off</div><hr />
          <div>Offboarding</div>
          <a href="#/" className="on">AdiosAmigo<span className="tag">App</span></a>
          <a href="#/" className="sub">Exit cases</a><div className="sub">Policy rules</div><div className="sub">Reports</div>
        </nav>
        <main className="main">
          <div className="crumb">Offboarding › AdiosAmigo › <a href="#/">Exit cases</a>{crumb && <> › <b>{crumb}</b></>}</div>
          {error && <div className="closed" style={{ background: 'var(--red)' }}>{error}</div>}
          {children}
        </main>
      </div>
    </>
  )
}
