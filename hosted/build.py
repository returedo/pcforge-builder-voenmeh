"""Build Cloudflare Pages assets from the Docker site."""
from pathlib import Path
import hashlib, json, os, secrets, shutil
base = Path(__file__).resolve().parent
src = base.parent
out = base/'dist'
shutil.copytree(src/'site',out,dirs_exist_ok=True,ignore=shutil.ignore_patterns('*.md'))
shutil.copyfile(base/'404.html',out/'404.html')
demo = None
if os.getenv('DEMO_EMAIL') and os.getenv('DEMO_PASSWORD'):
    salt = secrets.token_hex(32)
    demo = dict(email=os.environ['DEMO_EMAIL'].strip().lower(),salt=salt,
                digest=hashlib.pbkdf2_hmac('sha256',os.environ['DEMO_PASSWORD'].encode(),salt.encode(),100000).hex())
products = json.loads((src/'products.json').read_text('utf8'))
worker = 'const products='+json.dumps(products)+';\nconst demo='+json.dumps(demo)+';\n'+(base/'api.js').read_text('utf8')
(out/'_worker.js').write_text(worker,'utf8')
(out/'_routes.json').write_text(json.dumps(dict(version=1,include=['/api/*'],exclude=[])),'utf8')
