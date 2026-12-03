import { useEffect, useRef, useState } from 'react'
import { LIVE, api } from './api.js'
import { script, SLOTS, ACCESS, CLAIMS, SUCC_CHECKS } from './data.js'

const KEY = 'adiosamigo.cases.v1'
export const slug = (email) => email.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const stamp = () => new Date().toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const words = (s) => s.trim().split(/\s+/).filter(Boolean).length

function load() { if (LIVE) return {}; try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }

export function newCase(p) {
  const succ = p.successor.trim()
  const first = script(succ)[0]
  return {
    id: slug(p.email), email: p.email, name: p.name.trim(), role: p.role.trim(), team: p.team.trim(), manager: p.manager.trim(),
    successor: succ, lastDay: p.lastDay, exitType: p.exitType || 'Resignation', created: new Date().toISOString(),
    iv: { i: 0, followed: false, qa: [], slots: {}, msgs: [{ w: 'ai', t: first.q, chips: first.chips }] },
    review: { rate: {}, stars: 0, missed: '' }, checks: SUCC_CHECKS.map(() => false), accepted: false,
    removed: 0, assets: { laptop: false, badge: false }, pay: { approved: false }, letters: false,
    log: [{ at: stamp(), t: 'Exit case created from the HR system.' }, { at: stamp(), t: 'Risk scan completed: 41 tickets, 3 recurring areas. Top risk: month-end stuck callbacks (80).' }],
  }
}

export const done = (c) => c.iv.done ?? c.iv.i >= script(c.successor).length
export const claimsOf = (c) => c.runbook?.claims ?? CLAIMS
export const accessDone = (c) => c.removed >= ACCESS.length
export const closed = (c) => c.accepted && accessDone(c) && c.assets.laptop && c.assets.badge && c.pay.approved && c.letters

export function daysLeft(c) {
  if (!c.lastDay) return null
  const d = Math.ceil((new Date(c.lastDay + 'T18:30:00') - new Date()) / 86400000)
  return d
}
export function fmtDate(iso, add = 0) {
  if (!iso) return 'To be set'
  const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + add)
  return d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
}

// The 9 exit steps, derived from the case so the overview always matches what has actually been done.
export function stepsOf(c) {
  const ivDone = done(c), q = c.iv.i, total = c.iv.total ?? script(c.successor).length
  const assetsDone = c.assets.laptop && c.assets.badge
  const cl = claimsOf(c), cnt = (k) => cl.filter((x) => x.st === k).length
  const rbNote = `${cnt('supported')} supported, ${cnt('partly')} partly supported, ${cnt('leaver')} leaver only`
  const s = (status, note) => ({ status, note })
  return [
    { track: 'Knowledge', name: 'Risk scan', owner: 'AI', due: 'Done', ...s('done', c.scan ? `${c.scan.counts.tickets} tickets read. Top risk: ${c.scan.topic.name}` : '9 recurring tickets, 1 area with no documentation') },
    { track: 'Knowledge', name: 'AI interview', owner: c.name, due: ivDone ? 'Done' : 'Before last day', ...s(ivDone ? 'done' : q > 0 ? 'active' : 'wait', ivDone ? `${total} of ${total} knowledge areas covered` : `${q} of ${total} questions answered`) },
    { track: 'Knowledge', name: 'Verified runbook', owner: 'AI + ' + c.name.split(' ')[0], due: ivDone ? 'Done' : 'After interview', ...s(ivDone && (!LIVE || c.runbook) ? 'done' : ivDone ? 'active' : 'wait', ivDone ? (LIVE && !c.runbook ? 'Building and verifying' : rbNote) : 'Built from the interview') },
    { track: 'Knowledge', name: 'Successor acceptance', owner: c.successor || 'Successor TBD', due: c.accepted ? 'Done' : 'Before last day', ...s(c.accepted ? 'done' : ivDone ? 'warn' : 'wait', c.accepted ? 'Handover accepted' : `Checklist ${c.checks.filter(Boolean).length} of ${c.checks.length} complete`) },
    { track: 'Offboarding', name: 'Dates and deadlines set by policy', owner: 'Policy engine', due: 'Done', ...s('done', 'Notice, last day and settlement date from the agreement') },
    { track: 'Offboarding', name: 'Access removal', owner: 'IT · one click', due: c.lastDay ? fmtDate(c.lastDay).split(',')[1].trim().replace(/ \d{4}$/, '') + ', 18:30' : 'Last day', ...s(accessDone(c) ? 'done' : c.removed > 0 ? 'active' : 'wait', `${accessDone(c) ? ACCESS.length : c.removed} of ${ACCESS.length} accounts and licences removed`) },
    { track: 'Offboarding', name: 'Assets returned', owner: 'IT Service Desk', due: 'Last day', ...s(assetsDone ? 'done' : c.assets.laptop || c.assets.badge ? 'active' : 'wait', `Laptop ${c.assets.laptop ? 'returned' : 'pending'}, badge ${c.assets.badge ? 'returned' : 'pending'}`) },
    { track: 'Offboarding', name: 'Final pay and dues check', owner: 'Payroll', due: c.lastDay ? 'By ' + fmtDate(c.lastDay, 14).split(',')[1].trim().replace(/ \d{4}$/, '') : 'Within 14 days', ...s(c.pay.approved ? 'done' : assetsDone ? 'active' : 'wait', c.pay.approved ? 'Settlement approved' : assetsDone ? 'Waiting for settlement approval' : 'Starts after assets are returned') },
    { track: 'Offboarding', name: 'Letters and closure', owner: 'HR', due: 'After final pay', ...s(c.letters ? 'done' : c.pay.approved ? 'active' : 'wait', c.letters ? 'Relieving and experience letters issued' : 'Relieving and experience letters in draft') },
  ]
}

export function useStore() {
  const [cases, setCases] = useState(load)
  const [busy, setBusy] = useState(null) // { id, what } while the AI is working
  const [error, setError] = useState('')
  const dirty = useRef(new Set()), inflight = useRef(0), busyRef = useRef(null)
  busyRef.current = busy

  // Demo: save to this browser. Live: save changed cases to the API (the AI-written parts are owned by the server).
  useEffect(() => {
    if (!LIVE) { try { localStorage.setItem(KEY, JSON.stringify(cases)) } catch { /* storage blocked: keep working in memory */ } return }
    const ids = [...dirty.current]; dirty.current.clear()
    ids.forEach((id) => { if (!cases[id]) return; inflight.current++; api.save(cases[id]).catch((e) => setError(e.message)).finally(() => { inflight.current-- }) })
  }, [cases])

  // Live: everyone sees everyone's progress. Pull every 5 seconds unless a save or an AI call is in flight.
  useEffect(() => {
    if (!LIVE) return
    let alive = true
    const pull = async () => {
      if (inflight.current > 0 || busyRef.current) return
      try { const all = await api.list(); if (alive && inflight.current === 0 && !busyRef.current) { setCases(all); setError('') } } catch (e) { if (alive) setError('Cannot reach the API: ' + e.message) }
    }
    pull(); const t = setInterval(pull, 5000)
    return () => { alive = false; clearInterval(t) }
  }, [])

  const patch = (id, fn) => { dirty.current.add(id); setCases((all) => (all[id] ? { ...all, [id]: fn(all[id]) } : all)) }
  const put = (c) => setCases((a) => ({ ...a, [c.id]: c }))
  const log = (c, t) => ({ ...c, log: [{ at: stamp(), t }, ...c.log] })

  const store = {
    cases,
    busy, error,
    create: async (p) => {
      if (!LIVE) { const c = newCase(p); setCases((a) => ({ ...a, [c.id]: a[c.id] || c })); return c.id }
      setBusy({ id: slug(p.email), what: 'create' })
      try { const c = await api.create(p); put(c); return c.id } finally { setBusy(null) }
    },
    remove: (id) => { if (LIVE) api.remove(id).catch((e) => setError(e.message)); setCases((a) => { const n = { ...a }; delete n[id]; return n }) },
    ask: async (id, q) => { const r = await api.ask(id, q); put(r.case); return r },
    reminder: (id) => patch(id, (c) => log(c, `Reminder sent to ${c.name}.`)),

    // interview: a very short answer gets one sharper follow-up; otherwise the next question is asked
    answerDemo: (id, text) => patch(id, (c) => {
      const sc = script(c.successor), iv = c.iv, cur = sc[iv.i]
      if (!cur || !text.trim()) return c
      const msgs = [...iv.msgs, { w: 'me', t: text }]
      if (words(text) < 6 && !iv.followed) {
        return { ...c, iv: { ...iv, followed: true, slots: { ...iv.slots, [cur.slot]: 'partial' }, qa: [...iv.qa, { q: cur.q, a: text }], msgs: [...msgs, { w: 'ai', t: cur.follow, tag: 'Follow-up on a vague answer' }] } }
      }
      const i = iv.i + 1
      const next = sc[i]
      const out = { ...iv, i, followed: false, slots: { ...iv.slots, [cur.slot]: 'covered' }, qa: [...iv.qa, { q: iv.followed ? cur.follow : cur.q, a: text }],
        msgs: next ? [...msgs, { w: 'ai', t: next.q, chips: next.chips }] : [...msgs, { w: 'ai', t: 'Thanks, I have what I need. The runbook has been built and checked against your tickets and docs.' }] }
      let n = { ...c, iv: out }
      if (!next) n = log(n, `${c.name}: AI interview finished. Runbook verified (2 supported, 2 partly supported, 4 leaver only).`)
      return n
    }),
    rate: (id, claim, v) => patch(id, (c) => ({ ...c, review: { ...c.review, rate: { ...c.review.rate, [claim]: v } } })),
    stars: (id, n) => patch(id, (c) => ({ ...c, review: { ...c.review, stars: n } })),
    missed: (id, t) => patch(id, (c) => ({ ...c, review: { ...c.review, missed: t } })),
    check: (id, k) => patch(id, (c) => ({ ...c, checks: c.checks.map((v, i) => (i === k ? !v : v)) })),
    accept: (id) => patch(id, (c) => log({ ...c, accepted: true }, `${c.successor || 'Successor'} accepted the handover.`)),

    // one-click access removal: items are removed and verified one by one
    startRemoval: (id) => patch(id, (c) => log(c, `One-click access removal started (${ACCESS.length} items).`)),
    removeOne: (id) => patch(id, (c) => {
      const n = { ...c, removed: Math.min(ACCESS.length, c.removed + 1) }
      return n.removed >= ACCESS.length ? log(n, `Access removed and verified (${ACCESS.length} of ${ACCESS.length}). Audit record saved.`) : n
    }),
    asset: (id, k) => patch(id, (c) => log({ ...c, assets: { ...c.assets, [k]: true } }, `${k === 'laptop' ? 'Laptop' : 'Access badge'} returned.`)),
    approvePay: (id) => patch(id, (c) => log({ ...c, pay: { approved: true } }, 'Final settlement approved by Payroll.')),
    issueLetters: (id) => patch(id, (c) => {
      const n = log({ ...c, letters: true }, 'Relieving and experience letters issued.')
      return closed(n) ? log(n, 'Exit closed. All steps complete.') : n
    }),
    reset: () => setCases({}),
  }
  store.answer = async (id, text) => {
    if (!LIVE) return store.answerDemo(id, text)
    setCases((a) => ({ ...a, [id]: { ...a[id], iv: { ...a[id].iv, msgs: [...a[id].iv.msgs, { w: 'me', t: text }] } } }))
    setBusy({ id, what: 'answer' }); setError('')
    try {
      let c = await api.answer(id, text); put(c)
      if (c.iv.done && !c.runbook) { setBusy({ id, what: 'runbook' }); c = await api.runbook(id); put(c) }
    } catch (e) {
      setError(e.message)
      try { const all = await api.list(); if (all[id]) put(all[id]) } catch { /* keep the optimistic state */ }
    } finally { setBusy(null) }
  }
  return store
}
