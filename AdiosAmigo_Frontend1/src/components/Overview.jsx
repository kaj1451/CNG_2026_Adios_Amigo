import { stepsOf, daysLeft, fmtDate, closed, claimsOf } from '../store.js'
import { Card, Check, Pill, Bar, STATUS } from './ui.jsx'
import { PersonCard } from './CaseLayout.jsx'

export default function Overview({ c }) {
  const steps = stepsOf(c), k = steps.slice(0, 4), o = steps.slice(4)
  const kd = k.filter((x) => x.status === 'done').length, od = o.filter((x) => x.status === 'done').length
  const dl = daysLeft(c)
  const leaverOnly = claimsOf(c).filter((x) => x.st === 'leaver').length, total = c.iv.total ?? 8
  const attention = []
  if (steps[1].status !== 'done') attention.push(['AI interview not finished', `${c.name.split(' ')[0]} has covered ${c.iv.i} of ${total} knowledge areas`])
  if (steps[1].status === 'done' && !c.accepted) attention.push([`${c.successor || 'Successor'} has not accepted`, 'The exit cannot close until the handover is accepted'])
  if (steps[2].status === 'done' && !c.accepted) attention.push([`${leaverOnly} runbook claims are leaver only`, 'Successor must test them on a real ticket'])
  if (!c.assets.badge) attention.push(['Badge not returned', 'Due on the last working day'])
  if (!c.assets.laptop) attention.push(['Laptop not returned', 'Due on the last working day'])
  const row = (s, i) => (
    <tr key={s.name}><td style={{ width: 34 }}><Check s={s.status} /></td>
      <td><b>{s.name}</b><div className="mute small">{s.note}</div></td><td>{s.owner}</td><td className="nowrap">{s.due}</td><td>{STATUS[s.status]}</td></tr>
  )
  return (
    <>
      {closed(c) && <div className="closed">Exit closed. Every step is complete and the audit record is saved.</div>}
      <PersonCard c={c} left={
        <div className="facts">
          <div><div className="mute">Last working day</div><b>{fmtDate(c.lastDay)}</b></div>
          <div><div className="mute">Time left</div><b style={{ color: dl !== null && dl <= 10 ? 'var(--amber)' : undefined }}>{dl === null ? 'To be set' : dl < 0 ? 'Past' : `${dl} days`}</b></div>
          <div><div className="mute">Knowledge risk</div><Pill c={c.scan ? { High: 'red', Medium: 'amber', Low: 'green' }[c.scan.topic.level] : 'red'}>{c.scan ? `${c.scan.topic.level} · ${c.scan.topic.score}` : 'High · 80'}</Pill></div>
          <div><div className="mute">Successor</div><b>{c.successor || 'To be named'}</b></div>
        </div>} />
      <div className="grid g2" style={{ marginBottom: 16 }}>
        <Card title="Knowledge handover" right={<Pill c="blue">{kd} of 4 done</Pill>}><Bar pct={(kd / 4) * 100} /><p className="mute small" style={{ marginTop: 8 }}>{kd === 4 ? 'Handover accepted by the successor.' : kd >= 3 ? 'Runbook verified. Waiting for the successor to accept.' : 'Interview and runbook still to complete.'}</p></Card>
        <Card title="Offboarding" right={<Pill c="blue">{od} of 5 done</Pill>}><Bar pct={(od / 5) * 100} green /><p className="mute small" style={{ marginTop: 8 }}>Deadlines are set. Access removal is scheduled for the last working day.</p></Card>
      </div>
      <div className="grid g-main">
        <Card title="Exit steps"><div className="tw"><table>
          <thead><tr><th /><th>Step</th><th>Owner</th><th>Due</th><th>Status</th></tr></thead>
          <tbody>
            <tr className="grouprow"><td colSpan={5}>KNOWLEDGE TRACK</td></tr>{k.map(row)}
            <tr className="grouprow"><td colSpan={5}>OFFBOARDING TRACK</td></tr>{o.map(row)}
          </tbody></table></div></Card>
        <div className="col">
          <Card title="Needs attention" right={<Pill c="amber">{attention.length}</Pill>}>
            {attention.length === 0 ? <p className="mute">Nothing needs attention.</p> : attention.map(([t, s]) => (
              <div key={t} className="row" style={{ alignItems: 'flex-start', marginBottom: 10, flexWrap: 'nowrap' }}><Check s="warn" /><div><b>{t}</b><div className="mute small">{s}</div></div></div>))}
          </Card>
          <Card title="Deadlines from policy" right={<span className="mute small" style={{ fontWeight: 400 }}>HR editable</span>}>
            {[['Notice period', '60 days'], ['Access removal', 'Last day, 18:30'], ['Final settlement', 'Within 14 days'], ['Source', 'Agreement cl. 7, Policy HR-12']].map(([a, b], i) => (
              <div key={a}>{i > 0 && <div className="sep" />}<div className="row between"><span className="mute">{a}</span><b>{b}</b></div></div>))}
          </Card>
        </div>
      </div>
    </>
  )
}
