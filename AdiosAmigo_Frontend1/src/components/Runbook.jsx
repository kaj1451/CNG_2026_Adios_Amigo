import { useState } from 'react'
import { ST, GROUPS, SUCC_CHECKS } from '../data.js'
import { LIVE } from '../api.js'
import { done, claimsOf } from '../store.js'
import { Card, Pill, Check } from './ui.jsx'

function AskAI({ c, store }) {
  const [q, setQ] = useState(''), [busy, setBusy] = useState(false), [out, setOut] = useState(null), [err, setErr] = useState('')
  const go = async () => {
    if (!q.trim() || busy) return
    setBusy(true); setErr('')
    try { setOut(await store.ask(c.id, q.trim())); setQ('') } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <Card title="Ask the AI about this handover" right={<Pill c="blue">With sources</Pill>}>
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <input className="inp" value={q} placeholder="e.g. What do I do first if the queue age is high?" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} />
        <button className="btn" disabled={!q.trim() || busy} onClick={go}>{busy ? 'Asking…' : 'Ask'}</button>
      </div>
      {err && <p className="err">{err}</p>}
      {out && <div style={{ marginTop: 12 }}><div>{out.answer}</div>
        <div style={{ marginTop: 6 }}>{out.gap && <Pill c="amber">Not covered: ask the leaver</Pill>} {out.sources.map((s) => <Pill key={s} c="grey">{s}</Pill>)}</div></div>}
    </Card>
  )
}

export default function Runbook({ c, store }) {
  if (!done(c)) return (
    <Card title="Runbook not ready"><p className="mute">The runbook is built when the AI interview finishes. {c.name.split(' ')[0]} has answered {c.iv.i} of 8 questions.</p>
      <div style={{ marginTop: 12 }}><a className="btn" href={`#/case/${c.id}/interview`}>Go to the interview</a></div></Card>
  )
  if (LIVE && !c.runbook) return <Card title="Building the runbook"><p className="mute">The AI is writing the runbook from the interview and checking every step against the tickets. This takes about 20 seconds.</p></Card>
  const CLAIMS = claimsOf(c)
  const cnt = (k) => CLAIMS.filter((x) => x.st === k).length
  const checked = c.checks.filter(Boolean).length, all = checked === c.checks.length
  const rv = c.review
  return (
    <div className="grid g-main">
      <Card title={c.runbook?.title ?? 'Month-end stuck callbacks'} right={<Pill c="green">Verified</Pill>}>
        <p className="mute small" style={{ marginBottom: 6 }}>Every line is checked against tickets, wiki pages and call transcripts. Rate each line, then the successor accepts.</p>
        {Object.entries(GROUPS).map(([g, label]) => (
          <div key={g}><div className="grouprow" style={{ padding: '10px 0 2px', fontSize: 11, letterSpacing: '.06em' }}>{label.toUpperCase()}</div>
            {CLAIMS.filter((x) => x.g === g).map((x) => (
              <div className="claim" key={x.id}>
                <span className={`pill ${ST[x.st][1]}`} style={{ marginTop: 2 }}>{ST[x.st][0]}</span>
                <div className="t"><div>{x.text}</div><div className="mute small">{x.note}</div>
                  <div className="acts">{[['ok', 'Accurate', ''], ['d', 'Needs detail', 'd'], ['w', 'Wrong', 'w']].map(([v, l, cl]) => (
                    <button key={v} className={`mini ${rv.rate[x.id] === v ? 'sel ' + cl : ''}`} onClick={() => store.rate(c.id, x.id, v)} aria-pressed={rv.rate[x.id] === v}>{l}</button>))}</div></div>
              </div>))}
          </div>))}
        <div className="sep" />
        <div className="row"><b>How useful was this?</b>
          {[1, 2, 3, 4, 5].map((n) => <button key={n} className="mini" style={{ color: n <= rv.stars ? 'var(--amber)' : undefined, fontSize: 16 }} aria-label={`${n} stars`} onClick={() => store.stars(c.id, n)}>{n <= rv.stars ? '★' : '☆'}</button>)}</div>
        <label className="lbl" htmlFor="miss" style={{ marginTop: 10 }}>What did the AI miss?</label>
        <textarea id="miss" className="inp" rows={2} value={rv.missed} onChange={(e) => store.missed(c.id, e.target.value)} placeholder="Anything the runbook should also say" />
      </Card>
      <div className="col">
        {LIVE && <AskAI c={c} store={store} />}
        <Card title="Verification summary">
          {[['Supported by a ticket or doc', 'supported', 'p-green'], ['Partly supported', 'partly', 'p-amber'], ['Leaver only (successor must test)', 'leaver', 'p-violet'], ['Contradicted by tickets', 'contradicted', 'p-red']].map(([l, k, p]) => (
            <div key={k} className="row between" style={{ padding: '5px 0' }}><span>{l}</span><span className={`pill ${p}`}>{cnt(k)}</span></div>))}
          <div className="sep" /><div className="mute small">Every line shows the tickets that back it. Lines marked leaver only must be tested by the successor.</div>
        </Card>
        <Card title={`Successor acceptance${c.successor ? ': ' + c.successor : ''}`} right={c.accepted ? <Pill c="green">Accepted</Pill> : <Pill c="amber">{checked} of {c.checks.length}</Pill>}>
          {SUCC_CHECKS.map((t, i) => (
            <label key={t} className="row" style={{ padding: '6px 0', flexWrap: 'nowrap', cursor: c.accepted ? 'default' : 'pointer' }}>
              <input type="checkbox" checked={c.checks[i]} disabled={c.accepted} onChange={() => store.check(c.id, i)} /><span>{t}</span></label>))}
          <div style={{ marginTop: 12 }}>{c.accepted
            ? <div className="mute small"><Check s="done" /> Handover accepted. Access removal is unblocked.</div>
            : <button className="btn" disabled={!all} onClick={() => store.accept(c.id)}>Accept handover</button>}</div>
        </Card>
      </div>
    </div>
  )
}
