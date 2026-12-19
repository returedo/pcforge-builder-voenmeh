"""Smoke test for a local PCForge instance. Uses only Python's standard library."""
import json, os, urllib.request, http.cookiejar
client = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def request(path, data=None, method=None):
    raw = json.dumps(data).encode() if data is not None else None
    req = urllib.request.Request('http://127.0.0.1:8000/api/'+path, raw, {'Content-Type':'application/json'},method=method)
    with client.open(req,timeout=10) as response:
        return json.load(response)
assert request('health') == {'status':'ok','products':76}
assert len(request('products')) == 76
request('login',dict(email=os.environ['DEMO_EMAIL'],password=os.environ['DEMO_PASSWORD']))
assert request('me')['email']==os.environ['DEMO_EMAIL']
bid=request('builds',dict(name='Test PR4',items=[dict(id=1),dict(id=3)]))['id']
try:
    assert any(b['id']==bid and len(b['items'])==2 for b in request('builds'))
finally:
    request('builds/'+str(bid),method='DELETE')
request('logout',{})
print('PCForge OK')
