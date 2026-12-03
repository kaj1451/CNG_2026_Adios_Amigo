import { useEffect, useRef } from 'react'
import { ACCESS } from '../data.js'
import { accessDone, closed, fmtDate } from '../store.js'
import { Card, Pill, Bar, Check } from './ui.jsx'

const RISK = { high: ['High', 'p-red'], medium: ['Medium', 'p-amber'], low: ['Low', 'p-grey'] }

export default function Access({ c, store }) {
  const timer = useRef(null), running = useRef(false)
  const ad = accessDone(c)
  useEffect(() => () => clearInterval(timer.current), [])
  const start = () => {
    if (running.current || ad) return
    running.current = true; store.startRemoval(c.id)
    let n = c.removed
    timer.current = setInterval(() => {
      store.removeOne(c.id); n++
      if (n >= ACCESS.length) { clearInterval(timer.current); running.current = false }
    }, 450)
  }
  const busy = running.current && !ad
  const doneCount = Math.min(c.removed, ACCESS.length)
  const assets = [['laptop', 'Laptop', 'Dell Latitude · tag CDW-LT-4471'], ['badge', 'Access badge', 'Badge no. 20931']]
  const assetsDone = c.assets.laptop && c.assets.badge
  return (
    <>
      {closed(c) && <div className="closed">Exit closed. Every step is complete and the audit record is saved.</div>}
      <div className="grid g-main">
        <div className="col">
          <Card title="Access removal" right={ad ? <Pill c="green">All removed and verified</Pill> : <Pill c="blue">{doneCount} of {ACCESS.length}</Pill>}>
            <p className="mute small" style={{ marginBottom: 8 }}>Scheduled for {c.lastDay ? fmtDate(c.lastDay) + ', 18:30' : 'the last working day'}. One click removes everything below and checks each item.</p>
            <Bar pct={(doneCount / ACCESS.length) * 100} green={ad} />
            <div style={{ marginTop: 8 }}>{ACCESS.map(([sys, what, r], i) => {
              const st = i < doneCount ? 'done' : busy && i === doneCount ? 'active' : 'wait'
              return (
                <div className="acct" key={what}><Check s={st} />
                  <div className="s"><b>{sys}</b><div className="mute small">{what}</div></div>
                  <span className={`pill ${RISK[r][1]}`}>{RISK[r][0]}</span>
                  <span className="mute small" style={{ minWidth: 80, textAlign: 'right' }}>{st === 'done' ? 'Removed' : st === 'active' ? 'Removing' : 'Pending'}</span></div>)
            })}</div>
            <div style={{ marginTop: 14 }}><button className="btn" disabled={ad || busy} onClick={start}>{ad ? 'Access removed' : busy ? 'Removing…' : 'Remove all access now'}</button>
              {!c.accepted && !ad && <span className="mute small" style={{ marginLeft: 12 }}>Handover not yet accepted. You can still proceed.</span>}</div>
          </Card>
        </div>
        <div className="col">
          <Card title="Assets" right={assetsDone ? <Pill c="green">Returned</Pill> : <Pill c="amber">Pending</Pill>}>
            {assets.map(([k, n, d]) => (
              <div className="acct" key={k}><div className="s"><b>{n}</b><div className="mute small">{d}</div></div>
                {c.assets[k] ? <Pill c="green">Returned</Pill> : <button className="btn o" onClick={() => store.asset(c.id, k)}>Mark returned</button>}</div>))}
          </Card>
          <Card title="Final pay and dues" right={c.pay.approved ? <Pill c="green">Approved</Pill> : <Pill c="grey">{assetsDone ? 'Ready' : 'Waiting'}</Pill>}>
            <p className="mute small">Settlement is due within 14 days of the last day{c.lastDay ? ` (${fmtDate(c.lastDay, 14)})` : ''}. No amounts are held in this demo.</p>
            <div style={{ marginTop: 10 }}>{c.pay.approved ? <span className="mute small"><Check s="done" /> Approved by Payroll</span> : <button className="btn" disabled={!assetsDone} onClick={() => store.approvePay(c.id)}>Approve settlement</button>}</div>
          </Card>
          <Card title="Letters" right={c.letters ? <Pill c="green">Issued</Pill> : <Pill c="grey">Draft</Pill>}>
            <p className="mute small">Relieving letter and experience letter.</p>
            <div style={{ marginTop: 10 }}>{c.letters ? <span className="mute small"><Check s="done" /> Issued</span> : <button className="btn" disabled={!c.pay.approved} onClick={() => store.issueLetters(c.id)}>Issue letters</button>}</div>
          </Card>
        </div>
      </div>
    </>
  )
}
