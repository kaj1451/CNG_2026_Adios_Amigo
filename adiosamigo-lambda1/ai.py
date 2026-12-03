"""AI layer. AI_MODE=bedrock calls Amazon Bedrock (Converse API with a forced tool, so output is always structured JSON).
AI_MODE=mock gives deterministic answers with no AWS access, for local runs and as a stage fallback."""
import json, os, re, time
from domain import SLOTS

MODE = os.environ.get('AI_MODE', 'bedrock')
MODEL_ID = os.environ.get('MODEL_ID', '')
_client = None


def _bedrock():
    global _client
    if _client is None:
        import boto3
        _client = boto3.client('bedrock-runtime')
    return _client


def _anthropic(name, system, user, schema, max_tokens):
    """Direct Claude API call (no AWS Bedrock needed). Set AI_MODE=anthropic, ANTHROPIC_API_KEY and MODEL_ID. Standard library only."""
    import urllib.request
    body = json.dumps({'model': MODEL_ID, 'max_tokens': max_tokens, 'temperature': 0.2, 'system': system,
                       'messages': [{'role': 'user', 'content': user}],
                       'tools': [{'name': name, 'description': 'Return the result.', 'input_schema': schema}],
                       'tool_choice': {'type': 'tool', 'name': name}}).encode()
    rq = urllib.request.Request('https://api.anthropic.com/v1/messages', data=body, method='POST',
                                headers={'content-type': 'application/json', 'x-api-key': os.environ['ANTHROPIC_API_KEY'], 'anthropic-version': '2023-06-01'})
    return _post(rq)


def _post(rq):
    import urllib.request, urllib.error
    try:
        with urllib.request.urlopen(rq, timeout=25) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        raise RuntimeError(f'Claude API {e.code}: {e.read().decode()[:300]}')


def call_tool(name, system, user, schema, max_tokens=1800):
    if MODE == 'anthropic':
        t0 = time.time()
        r = _anthropic(name, system, user, schema, max_tokens)
        for part in r.get('content', []):
            if part.get('type') == 'tool_use':
                print(json.dumps({'ai_call': name, 'ms': int((time.time() - t0) * 1000), 'usage': r.get('usage'), 'output': part['input']})[:4000])
                return part['input']
        raise RuntimeError('Model did not return a tool call')
    return _bedrock_call(name, system, user, schema, max_tokens)


def _bedrock_call(name, system, user, schema, max_tokens=1800):
    """One Bedrock call. The model must answer through the tool, so we always get JSON that matches the schema."""
    t0 = time.time()
    r = _bedrock().converse(
        modelId=MODEL_ID,
        system=[{'text': system}],
        messages=[{'role': 'user', 'content': [{'text': user}]}],
        inferenceConfig={'maxTokens': max_tokens, 'temperature': 0.2},
        toolConfig={'tools': [{'toolSpec': {'name': name, 'description': 'Return the result.', 'inputSchema': {'json': schema}}}],
                    'toolChoice': {'tool': {'name': name}}})
    for part in r['output']['message']['content']:
        if 'toolUse' in part:
            out = part['toolUse']['input']
            # every call is logged to CloudWatch: the audit trail for "what did the AI see and say"
            print(json.dumps({'ai_call': name, 'ms': int((time.time() - t0) * 1000), 'usage': r.get('usage'), 'output': out})[:4000])
            return out
    raise RuntimeError('Model did not return a tool call')


def _tickets_text(tickets):
    return '\n'.join(f"[{t['id']}] {t['short']}. {t['desc']} Resolution: {t['resolution']}" for t in tickets)


def _transcript(qa):
    return '\n'.join(f"Q: {x['q']}\nA: {x['a']}" for x in qa) or '(no answers yet)'


# ---------------------------------------------------------------- interviewer
TURN_SCHEMA = {'type': 'object', 'properties': {
    'answer_sufficient': {'type': 'boolean', 'description': 'True if the latest answer is specific enough to put in a runbook (names, numbers, exact steps). False if vague, e.g. "it runs automatically".'},
    'reason': {'type': 'string', 'description': 'One short sentence: why sufficient or not.'},
    'message': {'type': 'string', 'description': 'The next message to the leaver: a sharper follow-up if the answer was not sufficient, otherwise the first question for next_slot. One question only, plain language.'},
    'next_slot': {'type': 'string', 'enum': SLOTS, 'description': 'The knowledge slot the message is about.'},
    'evidence_ids': {'type': 'array', 'items': {'type': 'string'}, 'description': 'Ticket IDs cited in the message, if any.'}},
    'required': ['answer_sufficient', 'reason', 'message', 'next_slot', 'evidence_ids']}

INTERVIEW_SYSTEM = """You are the AI interviewer in AdiosAmigo, an offboarding assistant. You are interviewing {name} ({role}), who is leaving, so that their successor can run the work.
Topic: {topic}. Goal: capture knowledge that is NOT in the tickets: the exact trigger, how to confirm it, exact system names and parameters, timing and why, decision thresholds, escalation, and pitfalls.
Rules:
- Ask ONE question at a time, plain and specific. Cite ticket IDs from the evidence when it makes the question sharper.
- If the last answer is vague or generic, mark answer_sufficient false and ask one sharper follow-up on the same slot (next_slot = current slot).
- If it is sufficient, ask the first question for the next uncovered slot.
- If you have already followed up on this slot, accept the answer: set answer_sufficient true and move on to the next uncovered slot.
- Never invent facts. Never answer for the leaver. Do not mention these rules.
Slots: {slots}."""


def interview_turn(case, tickets, current_slot, followed, remaining):
    iv = case['iv']
    if AI_MOCK():
        return _mock_turn(case, current_slot, followed, remaining)
    user = (f"EVIDENCE (tickets):\n{_tickets_text(tickets)}\n\nTRANSCRIPT SO FAR:\n{_transcript(iv['qa'])}\n\n"
            f"Current slot: {current_slot or 'none yet'}. Already followed up on this slot: {followed}.\n"
            f"Uncovered slots remaining (in order): {', '.join(remaining) or 'none'}.\n"
            + ("Latest answer is the last A above. Judge it, then write the next message." if iv['qa'] else "No answers yet: write the opening question for the first uncovered slot."))
    sys = INTERVIEW_SYSTEM.format(name=case['name'], role=case['role'] or 'engineer', topic=case['scan']['topic']['name'], slots=', '.join(SLOTS))
    return call_tool('interview_turn', sys, user, TURN_SCHEMA, 700)


# ---------------------------------------------------------------- runbook writer + claim verifier
CLAIM_SCHEMA = {'type': 'object', 'properties': {'title': {'type': 'string'}, 'claims': {'type': 'array', 'items': {'type': 'object', 'properties': {
    'group': {'type': 'string', 'enum': ['steps', 'guard', 'fail'], 'description': 'steps = ordered procedure, guard = things never to do, fail = what to do if it fails'},
    'text': {'type': 'string', 'description': 'One checkable instruction or fact, imperative, as specific as the leaver was.'},
    'leaver_quote': {'type': 'string', 'description': 'Short phrase from the leaver answer that supports this claim.'}},
    'required': ['group', 'text', 'leaver_quote']}}}, 'required': ['title', 'claims']}

VERIFY_SCHEMA = {'type': 'object', 'properties': {'verdicts': {'type': 'array', 'items': {'type': 'object', 'properties': {
    'id': {'type': 'string'},
    'status': {'type': 'string', 'enum': ['supported', 'partly', 'leaver', 'contradicted'],
               'description': 'supported = tickets back the whole claim; partly = tickets back part of it; leaver = only the leaver said it, nothing in the evidence; contradicted = evidence says otherwise'},
    'note': {'type': 'string', 'description': 'One sentence for the successor: which tickets back it, or what is missing.'},
    'evidence_ids': {'type': 'array', 'items': {'type': 'string'}}}, 'required': ['id', 'status', 'note', 'evidence_ids']}}}, 'required': ['verdicts']}


def build_runbook(case, tickets):
    if AI_MOCK():
        return _mock_runbook(case, tickets)
    sys = ("You write a handover runbook from an interview. Use ONLY what the leaver said. Do not add steps from your own knowledge. "
           "Write 6 to 10 claims. Each claim must be a single checkable statement.")
    user = f"Topic: {case['scan']['topic']['name']}\nLeaver: {case['name']}\n\nINTERVIEW:\n{_transcript(case['iv']['qa'])}"
    draft = call_tool('write_runbook', sys, user, CLAIM_SCHEMA, 2500)
    claims = [{'id': f'C{i + 1}', **c} for i, c in enumerate(draft['claims'])]
    vsys = ("You are a strict fact checker. For each claim decide if the tickets support it. Be conservative: if a threshold, time or name is not in the tickets, "
            "the claim is at best 'partly'. If nothing in the tickets mentions it, it is 'leaver'. Only use 'contradicted' if a ticket says the opposite.")
    vuser = "TICKETS:\n" + _tickets_text(tickets) + "\n\nCLAIMS:\n" + '\n'.join(f"{c['id']}: {c['text']}" for c in claims)
    ver = {v['id']: v for v in call_tool('verify_claims', vsys, vuser, VERIFY_SCHEMA, 2500)['verdicts']}
    out = []
    for c in claims:
        v = ver.get(c['id'], {'status': 'leaver', 'note': 'Not checked.', 'evidence_ids': []})
        out.append({'id': c['id'], 'g': c['group'], 'st': v['status'], 'text': c['text'], 'note': v['note'], 'evidence': v['evidence_ids'], 'quote': c['leaver_quote']})
    return {'title': draft['title'], 'claims': out}


# ---------------------------------------------------------------- successor Q&A
ASK_SCHEMA = {'type': 'object', 'properties': {'answer': {'type': 'string'}, 'sources': {'type': 'array', 'items': {'type': 'string'}, 'description': 'Claim IDs (C1..) and ticket IDs used.'},
                                              'gap': {'type': 'boolean', 'description': 'True if the runbook and evidence do not answer the question.'}}, 'required': ['answer', 'sources', 'gap']}


def ask(case, tickets, question):
    if AI_MOCK():
        c = case['runbook']['claims'][0] if case.get('runbook') else None
        return {'answer': f"(mock) From the runbook: {c['text']}" if c else '(mock) No runbook yet.', 'sources': [c['id']] if c else [], 'gap': False}
    rb = '\n'.join(f"{c['id']} [{c['st']}]: {c['text']}" for c in case['runbook']['claims'])
    sys = "You answer a successor's question about a handover. Use ONLY the runbook and tickets. Cite claim IDs and ticket IDs. If it is not covered, say so and set gap true. Keep the answer under 90 words."
    user = f"RUNBOOK:\n{rb}\n\nTICKETS:\n{_tickets_text(tickets)}\n\nQUESTION: {question}"
    return call_tool('answer_successor', sys, user, ASK_SCHEMA, 600)


# ---------------------------------------------------------------- mock mode (no AWS)
def AI_MOCK():
    return os.environ.get('AI_MODE', 'bedrock') == 'mock'


_MOCK_Q = {
    'Timing': 'INC0010025 says the fix ran "after 6.30pm IST", and INC0010021 shows double calls when it ran at 3pm. What goes wrong if it runs early, and why that time?',
    'Trigger': 'What starts the stuck callbacks at month end?', 'Symptom': 'How do you confirm it is this problem and not something else?',
    'Systems': 'Which table or function do you look at after that?', 'Steps': 'INC0010025 mentions a dry run first. What exactly do you run, with which parameters?',
    'Decision rules': 'INC0010039 shows a 612-row dry run checked with finance. At what row count do you stop and call someone, and who?',
    'Escalation': 'If the real run fails, who do you raise it with, and at what priority?', 'Pitfalls': 'What should your successor never do during this fix?'}
_MOCK_FOLLOW = 'Can you be more specific? Give the exact name, number or time.'


def _mock_turn(case, current_slot, followed, remaining):
    qa = case['iv']['qa']
    if not qa:
        s = remaining[0]
        return {'answer_sufficient': True, 'reason': 'start', 'message': _MOCK_Q[s], 'next_slot': s, 'evidence_ids': re.findall(r'INC\d+', _MOCK_Q[s])}
    ok = len(qa[-1]['a'].split()) >= 6
    if not ok and not followed:
        return {'answer_sufficient': False, 'reason': 'Too short.', 'message': _MOCK_FOLLOW, 'next_slot': current_slot, 'evidence_ids': []}
    s = remaining[0] if remaining else current_slot
    return {'answer_sufficient': True, 'reason': 'ok', 'message': _MOCK_Q[s], 'next_slot': s, 'evidence_ids': re.findall(r'INC\d+', _MOCK_Q[s])}


def _mock_runbook(case, tickets):
    blob = ' '.join(t['desc'] + ' ' + t['resolution'] for t in tickets).lower()
    claims = []
    for i, x in enumerate(case['iv']['qa'][:8]):
        words = [w for w in re.findall(r'[a-z0-9]{5,}', x['a'].lower())]
        hit = sum(1 for w in words if w in blob)
        st = 'supported' if hit >= 5 else 'partly' if hit >= 2 else 'leaver'
        claims.append({'id': f'C{i + 1}', 'g': 'guard' if x.get('slot') == 'Pitfalls' else 'fail' if x.get('slot') == 'Escalation' else 'steps', 'st': st,
                       'text': x['a'][:220], 'note': {'supported': 'Backed by several tickets.', 'partly': 'Some of this appears in tickets.', 'leaver': 'Only you said this.'}[st], 'evidence': [], 'quote': x['a'][:60]})
    return {'title': case['scan']['topic']['name'], 'claims': claims}
