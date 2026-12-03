// Scripted sample content for demo mode. In live mode these come from the backend (AI risk scan, interview, runbook, verification).
export const SLOTS = ['Trigger', 'Symptom', 'Systems', 'Steps', 'Timing', 'Decision rules', 'Escalation', 'Pitfalls']

export const script = (succ) => [
  { slot: 'Timing', chips: ['INC0010025', 'INC0010021'], q: 'INC0010025 says you ran the fix “after 6.30pm IST”, and in INC0010021 a colleague got double calls when he ran it at 3pm. What goes wrong if it runs early, and why?', follow: 'Can you give the exact time and the reason? INC0010025 says 6.30pm IST.' },
  { slot: 'Trigger', chips: [], q: 'What starts the stuck callbacks at month end?', follow: 'Which job or table is involved? Name it if you can.' },
  { slot: 'Symptom', chips: [], q: 'How do you confirm it is this problem and not something else?', follow: 'Which metric or screen do you open first, and what value tells you it is stuck?' },
  { slot: 'Systems', chips: [], q: 'Which table or function do you look at after that?', follow: 'Give the exact table, index or function name.' },
  { slot: 'Steps', chips: ['INC0010025'], q: 'INC0010025 says you did a dry run first. What exactly do you run, and with which parameters?', follow: 'Can you write the function name and the parameter exactly as you type it?' },
  { slot: 'Decision rules', chips: ['INC0010039'], q: 'INC0010039 shows a dry run of 612 rows and you checked with finance first. At what count do you stop and call someone, and who?', follow: 'Give the number that triggers the call, and the person.' },
  { slot: 'Escalation', chips: [], q: 'If the real run fails, who do you raise it with, and at what priority?', follow: 'Which portal or channel, and what priority?' },
  { slot: 'Pitfalls', chips: [], q: `What should ${succ || 'your successor'} never do during this fix?`, follow: 'Is there something that looks harmless but causes damage?' },
]

export const CLAIMS = [
  { id: 'C1', g: 'steps', st: 'leaver', text: 'Confirm: queue age above 2 hours, then list PENDING rows older than 2 hours in the callback table.', note: 'Only you said this.' },
  { id: 'C2', g: 'steps', st: 'supported', text: 'Dry run: run cb-reconcile with {"dryRun": true} and note the row count.', note: 'INC0010025, INC0010035 and INC0010039 all start with a dry run.' },
  { id: 'C3', g: 'steps', st: 'partly', text: 'If the count is above 500, stop and call Finance Ops before running.', note: 'INC0010039 shows a 612-row check with finance. The 500 threshold is not written anywhere.' },
  { id: 'C4', g: 'steps', st: 'partly', text: 'Run the real reconcile only after 18:30 IST on month-end.', note: 'INC0010025 and INC0010043 mention after 6.30pm. No source says why.' },
  { id: 'C5', g: 'steps', st: 'leaver', text: 'Run with {"dryRun": false}. Within 10 minutes the queue should drop and agents should see callbacks.', note: 'Only you said this.' },
  { id: 'C6', g: 'guard', st: 'supported', text: 'Never run early. Customers get double-dialled.', note: 'INC0010021 and INC0010022 describe double calls after an early run.' },
  { id: 'C7', g: 'guard', st: 'leaver', text: 'Never delete rows by hand. Reconcile keeps the audit fields Finance needs.', note: 'Only you said this.' },
  { id: 'C8', g: 'fail', st: 'leaver', text: 'Raise a vendor portal ticket at priority P2 and tell Finance Ops.', note: 'Only you said this.' },
]
export const ST = { supported: ['Supported', 'p-green'], partly: ['Partly supported', 'p-amber'], leaver: ['Leaver only', 'p-violet'], contradicted: ['Contradicted', 'p-red'] }
export const GROUPS = { steps: 'Steps', guard: 'Guardrails', fail: 'If it fails' }

export const ACCESS = [
  ['Microsoft Entra ID', 'Sign-in account', 'high'], ['Microsoft Entra ID', 'Group: Connect-Admins', 'high'], ['Microsoft Entra ID', 'Group: Connect-Support', 'medium'],
  ['AWS IAM Identity Center', 'Permission set: ConnectOps', 'high'], ['Amazon Connect', 'User and Admin security profile', 'high'],
  ['ServiceNow', 'Fulfiller role', 'medium'], ['Microsoft 365', 'E3 licence', 'low'], ['Intune', 'Laptop retire and wipe', 'medium'],
]
export const SUCC_CHECKS = ['Read the runbook', 'Confirmed access to the callback table and function', 'Ran the dry run on a real past ticket', 'Tested the 4 leaver-only claims']
export const EVIDENCE = { tickets: 41, docs: 2, calls: 1 }
