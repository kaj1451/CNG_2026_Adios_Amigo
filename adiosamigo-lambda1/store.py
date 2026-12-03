"""Case storage: DynamoDB when TABLE_NAME is set, otherwise an in-memory dict (local runs and tests)."""
import json, os
from domain import now


class Memory:
    def __init__(self): self.d = {}
    def get(self, i): return json.loads(self.d[i]) if i in self.d else None
    def put(self, case): self.d[case['id']] = json.dumps(case)
    def delete(self, i): self.d.pop(i, None)
    def all(self): return [json.loads(v) for v in self.d.values()]


class Dynamo:
    def __init__(self, table):
        import boto3
        self.t = boto3.resource('dynamodb').Table(table)
    def get(self, i):
        r = self.t.get_item(Key={'id': i}).get('Item')
        return json.loads(r['doc']) if r else None
    def put(self, case): self.t.put_item(Item={'id': case['id'], 'doc': json.dumps(case), 'updated': now()})
    def delete(self, i): self.t.delete_item(Key={'id': i})
    def all(self):
        out, kw = [], {}
        while True:
            r = self.t.scan(**kw)
            out += [json.loads(x['doc']) for x in r['Items']]
            if 'LastEvaluatedKey' not in r: return out
            kw['ExclusiveStartKey'] = r['LastEvaluatedKey']


_store = None
def get_store():
    global _store
    if _store is None:
        _store = Dynamo(os.environ['TABLE_NAME']) if os.environ.get('TABLE_NAME') else Memory()
    return _store
