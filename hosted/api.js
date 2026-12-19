const result=(data,status=200,extra={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store',...extra}});
const error=(msg,status=422)=>result({detail:msg},status);
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const enc=new TextEncoder();
async function digest(password,salt){
 const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),hash:'SHA-256',iterations:100000},key,256));
}
async function api(request,db,path){
 const method=request.method;
 const query=(sql,...params)=>db.prepare(sql).bind(...params);
 if(method==='GET' && path==='/api/health'){
  await db.prepare('SELECT id FROM users LIMIT 1').all();
  return result({status:'ok',products:products.length});
 }
 if(method==='GET' && path==='/api/products'){
  const cat=new URL(request.url).searchParams.get('category');
  return result(products.filter(p=>!cat||cat==='all'||p.category===cat));
 }
 if(method==='GET' && path.startsWith('/api/products/')){
  const p=products.find(x=>x.id===Number(path.split('/').pop()));
  return p?result(p):error('Товар не найден',404);
 }
 let data={};
 if(method==='POST'){
  if(path!='/api/logout'){
   try{data=await request.json()}catch{return error('Некорректные данные')}
   if(!data||typeof data!=='object')return error('Некорректные данные');
  }
 }
 const clean=x=>typeof x==='string'?x.trim():'';
 const name=clean(data.name),email=clean(data.email).toLowerCase(),password=data.password;
 const token=request.headers.get('Cookie')?.match(/(?:^|;\s*)pcforge_session=([a-f0-9]{64})(?:;|$)/)?.[1]||'';
 const cookie=(value,age)=>({'Set-Cookie':'pcforge_session='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age});
 if(method==='POST'&&['/api/login','/api/register','/api/feedback'].includes(path)){
  if(email.length>254||!/^\S+@[^@\s]+\.\S+$/.test(email))return error('Проверьте email');
  if(path!=='/api/login'&&(name.length<2||name.length>80))return error('Проверьте имя');
  if(path==='/api/feedback'){
   const msg=clean(data.message);
   if(msg.length<10||msg.length>2000)return error('Проверьте сообщение');
   await query('INSERT INTO feedback(name,email,message) VALUES(?,?,?)',name,email,msg).run();
   return result({ok:true},201);
  }
  if(typeof password!=='string'||password.length<8||password.length>128)return error('Проверьте пароль');
  if(demo && email===demo.email){
   await query('INSERT OR IGNORE INTO users(name,email,salt,digest) VALUES(?,?,?,?)','Демо PCForge',email,demo.salt,demo.digest).run();
  }
  if(path==='/api/register'){
   const salt=random();
   const r=await query('INSERT OR IGNORE INTO users(name,email,salt,digest) VALUES(?,?,?,?)',name,email,salt,await digest(password,salt)).run();
   return r.meta.changes?result({ok:true},201):error('Email уже зарегистрирован',409);
  }
  const u=await query('SELECT * FROM users WHERE email=?',email).first();
  if(!u||await digest(password,u.salt)!==u.digest)return error('Неверный email или пароль',401);
  const id=random();
  await db.batch([query('DELETE FROM sessions WHERE expires<?',Date.now()),query('INSERT INTO sessions VALUES(?,?,?)',id,u.id,Date.now()+86400000)]);
  return result({ok:true},200,cookie(id,86400));
 }
 if(path==='/api/logout'&&method==='POST'){
  if(token)await query('DELETE FROM sessions WHERE token=?',token).run();
  return result({ok:true},200,cookie('',0));
 }
 const u=token&&await query('SELECT users.id,name,email FROM users JOIN sessions ON users.id=sessions.uid WHERE token=? AND expires>?',token,Date.now()).first();
 if(!u)return error('Войдите в аккаунт',401);
 if(path==='/api/favorites'&&method==='GET'){
  const rows=await query('SELECT product_id FROM favorites WHERE uid=?',u.id).all();
  return result(rows.results.map(r=>r.product_id));
 }
 if(/^\/api\/favorites\/\d+$/.test(path)&&['PUT','DELETE'].includes(method)){
  const id=Number(path.split('/').pop());
  if(!products.some(p=>p.id===id))return error('Товар не найден',404);
  await query(method==='PUT'?'INSERT OR IGNORE INTO favorites(uid,product_id) VALUES(?,?)':'DELETE FROM favorites WHERE uid=? AND product_id=?',u.id,id).run();
  return result({ok:true});
 }
 if(path==='/api/me'&&method==='GET')return result(u);
 if(path==='/api/builds'&&method==='GET'){
  const rows=await query('SELECT id,name,items,created FROM builds WHERE uid=? ORDER BY id DESC',u.id).all();
  return result(rows.results.map(r=>({...r,items:JSON.parse(r.items)})));
 }
 if(path==='/api/builds'&&method==='POST'){
  if(!name||name.length>80||!Array.isArray(data.items)||!data.items.length||data.items.length>21)return error('Проверьте сборку');
  const seen=new Set(),items=[];
  for(const item of data.items){
   const p=products.find(p=>p.id===item?.id);
   if(!p||seen.has(p.category))return error('Проверьте комплектующие');
   seen.add(p.category);items.push({id:p.id,quantity:1});
  }
  const r=await query('INSERT INTO builds(uid,name,items) VALUES(?,?,?)',u.id,name,JSON.stringify(items)).run();
  return result({id:r.meta.last_row_id},201);
 }
 if(method==='DELETE'&&/^\/api\/builds\/\d+$/.test(path)){
  const r=await query('DELETE FROM builds WHERE uid=? AND id=?',u.id,Number(path.split('/').pop())).run();
  return r.meta.changes?result({ok:true}):error('Сборка не найдена',404);
 }
 return error('Не найдено',404);
}
export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(path.startsWith('/api/')) return api(request,env.DB,path);
 return env.ASSETS.fetch(request);
}};
