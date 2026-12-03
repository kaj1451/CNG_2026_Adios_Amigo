"""AdiosAmigo API: one Lambda behind an API Gateway HTTP API.
  GET  /health
  GET  /cases                 list all cases (shared progress)
  POST /cases                 create a case: runs the risk scan and asks the first interview question
  GET  /cases/{id}   PUT /cases/{id}   DELETE /cases/{id}
  POST /cases/{id}/answer     leaver answers: AI judges it, follows up or moves on
  POST /cases/{id}/runbook    builds the runbook from the interview and verifies each claim against tickets
  POST /cases/{id}/ask        successor asks the AI a question, answered with sources
"""
import json, re, traceback
import ai
from domain import SLOTS, MAX_TURNS, new_case, slug, stamp, evidence_for
from store import get_store

HEADERS = {'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*',
           'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS'}
SERVER_OWNED = ('iv', 'runbook', 'scan', 'created')  # the client may not overwrite what the AI produced


class HttpError(Exception):
    def __init__(self, code, msg): self.code, self.msg = code, msg


def resp(code, body):
    return {'statusCode': code, 'headers': HEADERS, 'body': json.dumps(body)}


def need_case(cid):
    c = get_store().get(cid)
    if not c: raise HttpError(404, 'Case not found')
    return c


def valid_email(e): return bool(re.fullmatch(r'[a-z0-9._%+-]+@cdw\.com', (e or '').strip().lower()))


# ---------------------------------------------------------------- interview
def advance(case, answer_text=None):
    """Runs one interview turn. Code owns the flow (slots, one follow-up per slot, hard stop); the model only judges and writes."""
    iv, ev = case['iv'], evidence_for(case)
    cur = iv['cur']
    if answer_text is not None:
        last_q = next((m['t'] for m in reversed(iv['msgs']) if m['w'] == 'ai'), '')
        iv['msgs'].append({'w': 'me', 't': answer_text})
        iv['qa'].append({'slot': cur, 'q': last_q, 'a': answer_text})
        iv['turns'] += 1
    others = [s for s in SLOTS if iv['slots'].get(s) != 'covered' and s != cur]
    remaining = others if answer_text is not None else [s for s in SLOTS if iv['slots'].get(s) != 'covered']
    r = ai.interview_turn(case, ev, cur, iv['followed'], remaining)
    chips = [e for e in r.get('evidence_ids', []) if any(t['id'] == e for t in ev)]
    if answer_text is None:  # opening question
        iv['cur'] = r['next_slot'] if r['next_slot'] in SLOTS else remaining[0]
        iv['msgs'].append({'w': 'ai', 't': r['message'], 'chips': chips})
        return case
    if not r['answer_sufficient'] and not iv['followed'] and iv['turns'] < MAX_TURNS:
        iv['followed'] = True
        iv['slots'][cur] = 'partial'
        iv['msgs'].append({'w': 'ai', 't': r['message'], 'tag': 'Follow-up on a vague answer', 'chips': chips})
        return case
    iv['slots'][cur] = 'covered'
    iv['followed'] = False
    iv['i'] = sum(1 for s in SLOTS if iv['slots'].get(s) == 'covered')
    if not others or iv['turns'] >= MAX_TURNS:
        iv['done'], iv['cur'] = True, None
        iv['msgs'].append({'w': 'ai', 't': 'Thanks, I have what I need. I am building the runbook and checking each step against your tickets.'})
        return case
    nxt = r['next_slot'] if r['next_slot'] in others else others[0]
    iv['cur'] = nxt
    iv['msgs'].append({'w': 'ai', 't': r['message'], 'chips': chips})
    return case


# ---------------------------------------------------------------- routes
def create_case(body):
    for k in ('email', 'name'):
        if not body.get(k, '').strip(): raise HttpError(400, f'{k} is required')
    if not valid_email(body['email']): raise HttpError(400, 'Use a CDW work email (name@cdw.com)')
    existing = get_store().get(slug(body['email']))
    if existing: return existing
    case = new_case(body)
    advance(case)
    get_store().put(case)
    return case


def put_case(cid, body):
    cur = need_case(cid)
    for k, v in body.items():
        if k not in SERVER_OWNED and k != 'id': cur[k] = v
    get_store().put(cur)
    return cur


def answer(cid, body):
    case = need_case(cid)
    text = (body.get('text') or '').strip()
    if not text: raise HttpError(400, 'text is required')
    if case['iv']['done']: return case
    advance(case, text[:2000])
    get_store().put(case)
    return case


def runbook(cid):
    case = need_case(cid)
    if not case['iv']['done']: raise HttpError(409, 'Interview is not finished')
    if case.get('runbook'): return case
    rb = ai.build_runbook(case, evidence_for(case))
    case['runbook'] = rb
    n = lambda s: sum(1 for c in rb['claims'] if c['st'] == s)
    case['log'].insert(0, {'at': stamp(), 't': f"{case['name']}: AI interview finished. Runbook verified ({n('supported')} supported, {n('partly')} partly supported, {n('leaver')} leaver only, {n('contradicted')} contradicted)."})
    get_store().put(case)
    return case


def ask(cid, body):
    case = need_case(cid)
    q = (body.get('question') or '').strip()
    if not q: raise HttpError(400, 'question is required')
    if not case.get('runbook'): raise HttpError(409, 'Runbook is not ready')
    r = ai.ask(case, evidence_for(case), q[:600])
    case['log'].insert(0, {'at': stamp(), 't': f"{case['successor'] or 'Successor'} asked the AI: {q[:80]}"})
    get_store().put(case)
    return {'answer': r['answer'], 'sources': r['sources'], 'gap': r['gap'], 'case': case}


def selftest():
    """Open /selftest in a browser: shows which part fails (database or AI) and the exact error text."""
    out = {'ai_mode': ai.MODE, 'model': ai.MODEL_ID or None}
    try:
        st = get_store(); st.put({'id': '_selftest', 'log': []}); ok = st.get('_selftest') is not None; st.delete('_selftest')
        out['database'] = 'ok' if ok else 'wrote but could not read back'
    except Exception as e:
        out['database'] = f'FAILED: {type(e).__name__}: {e}'
    if ai.MODE == 'mock':
        out['ai'] = 'skipped (mock mode)'
    else:
        try:
            r = ai.call_tool('ping', 'Answer only through the tool.', 'Set ok to true.', {'type': 'object', 'properties': {'ok': {'type': 'boolean'}}, 'required': ['ok']}, 50)
            out['ai'] = f'ok: {json.dumps(r)}'
        except Exception as e:
            out['ai'] = f'FAILED: {type(e).__name__}: {e}'[:600]
    return out


def handler(event, context=None):
    try:
        http = event.get('requestContext', {}).get('http', {})
        method, path = http.get('method', event.get('httpMethod', 'GET')), event.get('rawPath', event.get('path', '/'))
        path = re.sub(r'^/(prod|dev|\$default)(?=/)', '', path).rstrip('/') or '/'
        body = json.loads(event['body']) if event.get('body') else {}
        if method == 'OPTIONS': return resp(204, {})
        if path == '/selftest':
            return resp(200, selftest())
        if path == '/health': return resp(200, {'ok': True, 'ai': ai.MODE, 'model': ai.MODEL_ID or None})
        m = re.fullmatch(r'/cases(?:/([^/]+)(?:/(answer|runbook|ask))?)?', path)
        if not m: raise HttpError(404, 'Not found')
        cid, sub = m.group(1), m.group(2)
        if cid is None:
            if method == 'GET': return resp(200, {c['id']: c for c in get_store().all()})
            if method == 'POST': return resp(200, create_case(body))
        elif sub is None:
            if method == 'GET': return resp(200, need_case(cid))
            if method == 'PUT': return resp(200, put_case(cid, body))
            if method == 'DELETE': get_store().delete(cid); return resp(200, {'ok': True})
        elif method == 'POST':
            if sub == 'answer': return resp(200, answer(cid, body))
            if sub == 'runbook': return resp(200, runbook(cid))
            if sub == 'ask': return resp(200, ask(cid, body))
        raise HttpError(405, 'Method not allowed')
    except HttpError as e:
        return resp(e.code, {'error': e.msg})
    except Exception as e:  # never leak internals; the full error is in CloudWatch
        print('ERROR', repr(e), traceback.format_exc())
        return resp(500, {'error': 'Something went wrong. Check the Lambda logs.'})
