"""Case model, risk scan and shared constants. Mirrors the React store so both sides agree on shape."""
import json, os, re
from datetime import datetime, timezone

SLOTS = ['Trigger', 'Symptom', 'Systems', 'Steps', 'Timing', 'Decision rules', 'Escalation', 'Pitfalls']
SUCC_CHECKS = 4
MAX_TURNS = 14  # hard stop so a demo can never loop

with open(os.path.join(os.path.dirname(__file__), 'tickets.json')) as f:
    TICKETS = json.load(f)

# Topics the risk scan ranks. d = documentation coverage 0..1, p = other people who know it.
TOPICS = [
    {'key': 'monthend', 'name': 'Month-end stuck callbacks', 'd': 0.0, 'p': 1},
    {'key': 'lex', 'name': 'Lex V2 bot intent updates', 'd': 0.5, 'p': 1},
    {'key': 'reports', 'name': 'Quarterly licence usage reports', 'd': 1.0, 'p': 2},
]


def now():
    return datetime.now(timezone.utc).isoformat()


def stamp():
    return datetime.now(timezone.utc).strftime('%d %b %H:%M UTC')


def slug(email):
    return re.sub(r'[^a-z0-9]+', '-', email.lower()).strip('-')


def risk_score(d, p, tickets):
    """Plain code, not a model: 100 x (0.4(1-d) + 0.4/(1+p) + 0.2a), a = min(1, tickets/8)."""
    a = min(1.0, tickets / 8)
    return round(100 * (0.4 * (1 - d) + 0.4 / (1 + p) + 0.2 * a))


def level(score):
    return 'High' if score >= 65 else 'Medium' if score >= 40 else 'Low'


def risk_scan():
    ranked = []
    for t in TOPICS:
        n = sum(1 for x in TICKETS if x['topic'] == t['key'])
        s = risk_score(t['d'], t['p'], n)
        ranked.append({**t, 'tickets': n, 'score': s, 'level': level(s)})
    ranked.sort(key=lambda x: -x['score'])
    top = ranked[0]
    return {'topic': top, 'ranked': ranked, 'counts': {'tickets': len(TICKETS), 'docs': 2, 'calls': 1}}


def evidence_for(case):
    key = case['scan']['topic']['key']
    return [t for t in TICKETS if t['topic'] == key]


def new_case(p):
    email = p['email'].strip().lower()
    scan = risk_scan()
    return {
        'id': slug(email), 'email': email, 'name': p['name'].strip(), 'role': p.get('role', '').strip(), 'team': p.get('team', '').strip(),
        'manager': p.get('manager', '').strip(), 'successor': p.get('successor', '').strip(), 'lastDay': p.get('lastDay', ''),
        'exitType': p.get('exitType') or 'Resignation', 'created': now(),
        'iv': {'i': 0, 'total': len(SLOTS), 'cur': None, 'followed': False, 'done': False, 'turns': 0, 'qa': [], 'slots': {}, 'msgs': []},
        'scan': scan, 'runbook': None,
        'review': {'rate': {}, 'stars': 0, 'missed': ''}, 'checks': [False] * SUCC_CHECKS, 'accepted': False,
        'removed': 0, 'assets': {'laptop': False, 'badge': False}, 'pay': {'approved': False}, 'letters': False,
        'log': [{'at': stamp(), 't': 'Exit case created from the HR system.'},
                {'at': stamp(), 't': f"Risk scan completed: {len(TICKETS)} tickets read. Top risk: {scan['topic']['name']} (score {scan['topic']['score']})."}],
    }
