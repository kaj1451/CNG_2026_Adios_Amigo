import { useState } from 'react'
import { lookup, validEmail, DOMAIN } from '../roster.js'
import { stepsOf, closed, fmtDate } from '../store.js'
import { Card, Pill, Bar } from './ui.jsx'

const BLANK = { email: '', name: '', role: '', team: '', manager: '', successor: '', lastDay: '', exitType: 'Resignation' }

export default function Cases({ store }) {
  const [p, setP] = useState(BLANK)
  const [stage, setStage] = useState(0) // 0 = enter email, 1 = confirm details
  const [err, setErr] = useState('')
  const set = (k) => (e) => setP({ ...p, [k]: e.target.value })
  const list = Object.values(store.cases).sort((a, b) => b.created.localeCompare(a.created))

  const next = () => {
    if (!validEmail(p.email)) return setErr(`Enter a work email ending in @${DOMAIN}`)
    setErr(''); setP({ ...p, ...lookup(p.email).profile }); setStage(1)
  }
  const creating = store.busy?.what === 'create'
  const create = async () => {
    if (!p.name.trim() || !p.role.trim()) return setErr('Name and role are required')
    setErr('')
    try { const id = await store.create(p); window.location.hash = `#/case/${id}/overview` } catch (e) { setErr(e.message) }
  }

  return (
    <>
      <div className="head"><h1>Exit cases</h1></div>
      <div className="tabs"><a className="on">All cases</a></div>
      <div className="grid g-main">
        <Card title="Cases in progress" right={<Pill c="blue">{list.length}</Pill>}>
          {list.length === 0 ? <p className="mute">No exit cases yet. Start one on the right with a CDW work email.</p> : (
            <div className="tw"><table className="list">
              <thead><tr><th>Person</th><th>Last day</th><th>Progress</th><th>Status</th></tr></thead>
              <tbody>{list.map((c) => {
                const st = stepsOf(c), n = st.filter((x) => x.status === 'done').length
                return (
                  <tr key={c.id}>
                    <td><a href={`#/case/${c.id}/overview`} style={{ color: 'var(--blue)' }}>{c.name}</a><div className="mute small" style={{ fontWeight: 400 }}>{c.email}</div></td>
                    <td className="nowrap">{c.lastDay ? fmtDate(c.lastDay).replace(/, \d{4}$/, '') : 'To be set'}</td>
                    <td style={{ minWidth: 120 }}><Bar pct={(n / 9) * 100} green={n === 9} /><div className="mute small">{n} of 9 steps</div></td>
                    <td>{closed(c) ? <Pill c="green">Exit closed</Pill> : <Pill c="blue">In progress</Pill>}</td>
                  </tr>)
              })}</tbody>
            </table></div>
          )}
        </Card>

        <Card title="Start an exit case">
          {stage === 0 ? (
            <>
              <label className="lbl" htmlFor="email">CDW work email of the person leaving</label>
              <input id="email" className="inp" type="email" placeholder={`name@${DOMAIN}`} value={p.email} onChange={set('email')} onKeyDown={(e) => e.key === 'Enter' && next()} />
              <p className="mute small" style={{ marginTop: 6 }}>The name is taken from the email. Role, team and manager come from the HR roster when the person is listed; otherwise you confirm them next.</p>
              {err && <p className="err">{err}</p>}
              <div style={{ marginTop: 12 }}><button className="btn" onClick={next}>Continue</button></div>
            </>
          ) : (
            <>
              <div className="form">
                <div><label className="lbl" htmlFor="n">Name</label><input id="n" className="inp" value={p.name} onChange={set('name')} /></div>
                <div><label className="lbl" htmlFor="r">Role</label><input id="r" className="inp" value={p.role} onChange={set('role')} placeholder="e.g. Amazon Connect Support Engineer" /></div>
                <div><label className="lbl" htmlFor="t">Team</label><input id="t" className="inp" value={p.team} onChange={set('team')} /></div>
                <div><label className="lbl" htmlFor="m">Manager</label><input id="m" className="inp" value={p.manager} onChange={set('manager')} /></div>
                <div><label className="lbl" htmlFor="s">Successor</label><input id="s" className="inp" value={p.successor} onChange={set('successor')} placeholder="Who takes over" /></div>
                <div><label className="lbl" htmlFor="d">Last working day</label><input id="d" className="inp" type="date" value={p.lastDay} onChange={set('lastDay')} /></div>
                <div><label className="lbl" htmlFor="x">Exit type</label><select id="x" className="inp" value={p.exitType} onChange={set('exitType')}><option>Resignation</option><option>Termination</option><option>Contract end</option><option>Absconding</option></select></div>
              </div>
              {err && <p className="err">{err}</p>}
              <div className="row" style={{ marginTop: 14 }}><button className="btn o" onClick={() => setStage(0)}>Back</button><button className="btn" disabled={creating} onClick={create}>{creating ? 'Scanning tickets and preparing the interview…' : 'Create exit case'}</button></div>
            </>
          )}
        </Card>
      </div>
    </>
  )
}
