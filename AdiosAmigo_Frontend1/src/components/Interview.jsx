import { useEffect, useRef, useState } from 'react'
import { script, SLOTS, EVIDENCE } from '../data.js'
import { LIVE } from '../api.js'
import { done } from '../store.js'
import { Card, Pill, Bar, Check } from './ui.jsx'

export default function Interview({ c, store }) {
  const sc = script(c.successor), total = c.iv.total ?? sc.length
  const working = store.busy?.id === c.id ? store.busy.what : null
  const topic = c.scan?.topic, ev = c.scan?.counts ?? EVIDENCE
  const [txt, setTxt] = useState('')
  const end = useRef(null)
  const fin = done(c)
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }) }, [c.iv.msgs.length, working])
  const send = () => { if (!txt.trim() || fin || working) return; store.answer(c.id, txt.trim()); setTxt('') }
  const covered = SLOTS.filter((s) => c.iv.slots[s] === 'covered').length
  const cur = fin ? null : (c.iv.cur ?? sc[c.iv.i]?.slot)

  return (
    <div className="grid g-main">
      <div className="card" style={{ padding: 0 }}>
        <div className="row between" style={{ padding: '14px 20px', borderBottom: '1px solid var(--line)' }}>
          <div><b>Topic: {topic?.name ?? 'Month-end stuck callbacks'}</b><div className="mute small">{topic ? `Chosen by the risk scan · risk ${topic.score} (${topic.level}) · ${topic.tickets} tickets · ${LIVE ? 'live AI on Amazon Bedrock' : 'scripted demo mode'}` : 'Chosen by the risk scan · 9 tickets · no documentation (sample topic in demo mode)'}</div></div>
          {fin ? <Pill c="green">Interview complete</Pill> : <Pill c="green">In progress · {LIVE ? `${c.iv.i} of ${total} covered` : `Q${c.iv.i + 1} of ${total}`}</Pill>}
        </div>
        <div className="chat" aria-live="polite">
          {c.iv.msgs.map((m, i) => m.w === 'ai' ? (
            <div key={i} className="msg"><span className="aib">AI</span><div className="bub">{m.tag && <div className="mute small" style={{ marginBottom: 2 }}>{m.tag}</div>}{m.t}
              {m.chips?.length > 0 && <div style={{ marginTop: 7 }}>{m.chips.map((x) => <Pill key={x} c="blue">{x}</Pill>)}</div>}</div></div>
          ) : <div key={i} className="msg me"><div className="bub">{m.t}</div></div>)}
          {working && <div className="msg"><span className="aib">AI</span><div className="bub mute">{working === 'runbook' ? 'Building the runbook and checking every step against your tickets…' : 'Thinking…'}</div></div>}
          <div ref={end} />
        </div>
        <div className="row" style={{ padding: '14px 20px', borderTop: '1px solid var(--line)', flexWrap: 'nowrap' }}>
          {fin ? <><span className="mute" style={{ flex: 1 }}>{LIVE && !c.runbook ? 'Building the runbook…' : 'The runbook is ready for review.'}</span><a className="btn" href={`#/case/${c.id}/runbook`}>Open the runbook</a></> : <>
            <textarea className="inp" rows={2} style={{ flex: 1 }} value={txt} disabled={Boolean(working)} placeholder="Type the answer. Try a one-word answer once to see the AI push back." onChange={(e) => setTxt(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
            <button className="btn" disabled={!txt.trim() || Boolean(working)} onClick={send}>Send</button></>}
        </div>
      </div>
      <div className="col">
        <Card title="Knowledge coverage" right={<Pill c="blue">{covered} of {total}</Pill>}>
          <Bar pct={(covered / total) * 100} />
          <div style={{ marginTop: 8 }}>{SLOTS.map((s) => {
            const st = c.iv.slots[s] === 'covered' ? 'done' : s === cur ? 'active' : 'wait'
            return <div key={s} className="row" style={{ padding: '6px 0', flexWrap: 'nowrap' }}><Check s={st} /><span>{s}</span><span className="mute small" style={{ marginLeft: 'auto' }}>{st === 'done' ? 'Covered' : st === 'active' ? 'Asking now' : 'To do'}</span></div>
          })}</div>
        </Card>
        <Card title="Evidence the AI is using">
          {[['Tickets worked by ' + c.name.split(' ')[0], ev.tickets], ['Wiki pages and SOPs', ev.docs], ['Team call transcripts', ev.calls]].map(([a, b]) => <div key={a} className="row between" style={{ padding: '5px 0' }}><span>{a}</span><b>{b}</b></div>)}
          <div className="sep" /><div className="mute small">Read-only access. Every answer is linked back to its source, and nothing is written to your systems.</div>
        </Card>
      </div>
    </div>
  )
}
