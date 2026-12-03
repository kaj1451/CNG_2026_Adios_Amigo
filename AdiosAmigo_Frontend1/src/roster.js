// Stand-in for the HR roster. In production this lookup is a call to the HR system (Workday) or Entra ID.
// Add rows here to prefill details for specific people. Anyone not listed can still be entered by hand.
export const ROSTER = {
  'sarenu.m@cdw.com': { name: 'Sarenu M', role: 'Amazon Connect Support Engineer', team: 'Managed Services', manager: '', successor: '' },
}

export const DOMAIN = 'cdw.com'

export function nameFromEmail(email) {
  return (email.split('@')[0] || '').split(/[._-]+/).filter(Boolean).map((p) => p[0].toUpperCase() + p.slice(1)).join(' ')
}

export function validEmail(e) {
  return new RegExp(`^[a-z0-9._%+-]+@${DOMAIN.replace('.', '\\.')}$`, 'i').test((e || '').trim())
}

export function lookup(email) {
  const e = email.trim().toLowerCase()
  const r = ROSTER[e]
  return { found: !!r, profile: { email: e, name: r?.name || nameFromEmail(e), role: r?.role || '', team: r?.team || '', manager: r?.manager || '', successor: r?.successor || '' } }
}
