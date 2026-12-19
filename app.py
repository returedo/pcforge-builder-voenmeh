from pathlib import Path
import os
import sqlite3, json, secrets, time, re
from contextlib import contextmanager, asynccontextmanager
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from cryptography.hazmat.primitives.kdf.argon2 import Argon2id
from cryptography.exceptions import InvalidKey
BASE=Path(__file__).resolve().parent
DB=Path(os.environ.get('PCFORGE_DB') or BASE/'pcforge.sqlite3')
SECURE=os.getenv('PCFORGE_SECURE','0')=='1'
def hash_password(password):
    kdf = Argon2id(salt=secrets.token_bytes(16), length=32, iterations=3, lanes=4, memory_cost=65536)
    return kdf.derive_phc_encoded(password.encode())
@contextmanager
def db():
    con=sqlite3.connect(DB); con.row_factory=sqlite3.Row; con.execute('PRAGMA foreign_keys=ON')
    try:
        with con: yield con
    finally: con.close()
catalog={p['id']:p for p in json.loads((BASE/'products.json').read_text(encoding='utf-8'))}
def init():
    DB.parent.mkdir(parents=True,exist_ok=True)
    with db() as c:
        c.executescript('''CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, name TEXT, category TEXT, label TEXT, spec TEXT, price INTEGER, image TEXT, page TEXT, brand TEXT, watts INTEGER);
        CREATE TABLE IF NOT EXISTS favorites(uid INTEGER REFERENCES users(id) ON DELETE CASCADE,product_id INTEGER REFERENCES products(id),PRIMARY KEY(uid,product_id));
        CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,expires INTEGER);
        CREATE TABLE IF NOT EXISTS builds(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id),name TEXT NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS build_items(build_id INTEGER REFERENCES builds(id) ON DELETE CASCADE,product_id INTEGER REFERENCES products(id),quantity INTEGER CHECK(quantity>0),PRIMARY KEY(build_id,product_id));
        CREATE TABLE IF NOT EXISTS feedback(id INTEGER PRIMARY KEY,name TEXT,email TEXT,message TEXT);''')
        # Keep older saved records intact while excluding retired categories.
        c.execute("CREATE VIEW IF NOT EXISTS current_products AS SELECT * FROM products WHERE category NOT IN ('os','monitor','optical')")
        for p in catalog.values():
            c.execute('INSERT INTO products VALUES(:id,:name,:category,:label,:spec,:price,:image,:page,:brand,:watts) ON CONFLICT(id) DO UPDATE SET image=excluded.image,spec=excluded.spec,name=excluded.name,price=excluded.price,watts=excluded.watts,brand=excluded.brand',p)
        email=os.getenv('DEMO_EMAIL','').strip().lower()
        password=os.getenv('DEMO_PASSWORD','')
        if email and len(password)>=8 and not c.execute('SELECT 1 FROM users WHERE email=?',(email,)).fetchone():
            c.execute('INSERT OR IGNORE INTO users(name,email,password_hash) VALUES(?,?,?)',('Демо PCForge',email,hash_password(password)))
@asynccontextmanager
async def lifespan(app):
    init(); yield
app=FastAPI(title='PCForge API',lifespan=lifespan)
@app.middleware('http')
async def disable_dev_cache(request: Request, call_next):
    for key in (b'if-none-match', b'if-modified-since'):
        request.scope['headers'] = [(k,v) for k,v in request.scope['headers'] if k.lower()!=key]
    response = await call_next(request)
    response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
    response.headers['Pragma'] = 'no-cache'
    response.headers['Expires'] = '0'
    return response

class Login(BaseModel):
    email:str=Field(max_length=254); password:str=Field(min_length=8,max_length=128)
class Register(Login): name:str=Field(min_length=2,max_length=80)
class Feedback(BaseModel):
    name:str=Field(min_length=2,max_length=80); email:str=Field(max_length=254); message:str=Field(min_length=10,max_length=2000)
class Item(BaseModel):
    id:int; quantity:int=Field(default=1,ge=1,le=10)
class Build(BaseModel):
    name:str=Field(min_length=1,max_length=80); items:list[Item]=Field(min_length=1,max_length=21)
def email_value(email):
    email=email.strip().lower()
    if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',email): raise HTTPException(422,'Некорректный email')
    return email
def user(request):
    with db() as c:
        u=c.execute('SELECT users.id,name,email FROM users JOIN sessions ON users.id=sessions.user_id WHERE token=? AND expires>?',(request.cookies.get('session',''),int(time.time()))).fetchone()
    if not u: raise HTTPException(401,'Войдите в аккаунт')
    return dict(u)
@app.get('/api/health')
def health():
    with db() as c:
        return {'status':'ok','products':c.execute('SELECT count(*) FROM current_products').fetchone()[0]}
@app.get('/api/products')
def products(category:str='all'):
    with db() as c:
        return [catalog[r["id"]] for r in c.execute('SELECT * FROM current_products WHERE ?=\'all\' OR category=? ORDER BY id',(category,category))]
@app.get('/api/products/{id}')
def product(id:int):
    with db() as c: r=c.execute('SELECT * FROM current_products WHERE id=?',(id,)).fetchone()
    if not r: raise HTTPException(404,'Товар не найден')
    return catalog[id]

@app.get('/api/favorites')
def favorites(request:Request):
    uid=user(request)['id']
    with db() as c:
        return [r[0] for r in c.execute('SELECT product_id FROM favorites WHERE uid=?',(uid,)) if r[0] in catalog]

@app.put('/api/favorites/{id}')
@app.delete('/api/favorites/{id}')
def favorite(id:int,request:Request):
    uid=user(request)['id']
    if id not in catalog: raise HTTPException(404,'Товар не найден')
    with db() as c:
        if request.method=='PUT':
            c.execute('INSERT OR IGNORE INTO favorites VALUES(?,?)',(uid,id))
        else:
            c.execute('DELETE FROM favorites WHERE uid=? AND product_id=?',(uid,id))
    return {'ok':True}

@app.post('/api/register',status_code=201)
def register(data:Register):
    email=email_value(data.email)
    if len(data.name.strip())<2: raise HTTPException(422,'Введите имя')
    try:
        with db() as c: c.execute('INSERT INTO users(name,email,password_hash) VALUES(?,?,?)',(data.name.strip(),email,hash_password(data.password)))
    except sqlite3.IntegrityError: raise HTTPException(409,'Email уже зарегистрирован')
    return {'ok':True}
@app.post('/api/login')
def login(data:Login,response:Response):
    with db() as c:
        r=c.execute('SELECT * FROM users WHERE email=?',(email_value(data.email),)).fetchone()
        valid = bool(r)
        if r:
            try:
                Argon2id.verify_phc_encoded(data.password.encode(), r['password_hash'])
            except (InvalidKey, ValueError):
                valid = False
        if not valid: raise HTTPException(401,'Неверный email или пароль')
        token=secrets.token_urlsafe(32); c.execute('DELETE FROM sessions WHERE expires<?',(int(time.time()),)); c.execute('INSERT INTO sessions VALUES(?,?,?)',(token,r['id'],int(time.time())+86400))
    response.set_cookie('session',token,secure=SECURE,httponly=True,samesite='strict',max_age=86400)
    return {'ok':True}
@app.post('/api/logout')
def logout(request:Request,response:Response):
    with db() as c: c.execute('DELETE FROM sessions WHERE token=?',(request.cookies.get('session',''),))
    response.delete_cookie('session'); return {'ok':True}
@app.get('/api/me')
def me(request:Request): return user(request)
@app.post('/api/feedback',status_code=201)
def feedback(data:Feedback):
    with db() as c: c.execute('INSERT INTO feedback(name,email,message) VALUES(?,?,?)',(data.name.strip(),email_value(data.email),data.message.strip()))
    return {'ok':True}
@app.post('/api/builds',status_code=201)
def save_build(data:Build,request:Request):
    u=user(request)
    with db() as c:
        seen=set()
        for item in data.items:
            p=c.execute('SELECT category FROM current_products WHERE id=?',(item.id,)).fetchone()
            if not p or p['category'] in seen: raise HTTPException(422,'Некорректные или повторные компоненты')
            seen.add(p['category'])
        bid=c.execute('INSERT INTO builds(user_id,name) VALUES(?,?)',(u['id'],data.name.strip())).lastrowid
        for item in data.items: c.execute('INSERT INTO build_items VALUES(?,?,?)',(bid,item.id,item.quantity))
    return {'id':bid}
@app.get('/api/builds')
def builds(request:Request):
    u=user(request)
    with db() as c:
        result=[]
        for r in c.execute('SELECT * FROM builds WHERE user_id=? ORDER BY id DESC',(u['id'],)):
            b=dict(r); b['items']=[dict(x) for x in c.execute('SELECT product_id AS id,quantity FROM build_items WHERE build_id=? AND product_id IN (SELECT id FROM current_products)',(r['id'],))]; result.append(b)
        return result
@app.delete('/api/builds/{id}')
def delete_build(id:int,request:Request):
    u=user(request)
    with db() as c:
        if not c.execute('DELETE FROM builds WHERE id=? AND user_id=?',(id,u['id'])).rowcount: raise HTTPException(404,'Сборка не найдена')
    return {'ok':True}
app.mount('/',StaticFiles(directory=BASE/'site',html=True),name='site')
