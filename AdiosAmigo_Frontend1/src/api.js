// Demo mode (no VITE_API_URL): everything runs in the browser with scripted sample content.
// Live mode (VITE_API_URL set): cases live in DynamoDB and the AI interview, runbook and claim checks run on Amazon Bedrock.
export const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
export const LIVE = Boolean(API)

async function req(method, path, body) {
  const r = await fetch(API + path, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`)
  return j
}

export const api = {
  list: () => req('GET', '/cases'),
  create: (p) => req('POST', '/cases', p),
  save: (c) => req('PUT', `/cases/${c.id}`, c),
  remove: (id) => req('DELETE', `/cases/${id}`),
  answer: (id, text) => req('POST', `/cases/${id}/answer`, { text }),
  runbook: (id) => req('POST', `/cases/${id}/runbook`),
  ask: (id, question) => req('POST', `/cases/${id}/ask`, { question }),
  health: () => req('GET', '/health'),
}
