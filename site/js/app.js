'use strict';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const money=n=>new Intl.NumberFormat('ru-RU').format(n)+' ₽';
const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const e=escapeHTML;
async function api(path,method='GET',data){const r=await fetch('/api/'+path,{method,headers:data?{'Content-Type':'application/json'}:{},body:data?JSON.stringify(data):undefined}); const j=await r.json(); if(!r.ok){const err=new Error(typeof j.detail==='string'?j.detail:'Проверьте введённые данные');err.status=r.status;throw err;}return j;}
const accessories={"headphones": "Наушники", "keyboard": "Клавиатура", "mouse": "Мышь", "speakers": "Колонки", "webcam": "Веб-камера", "audio": "Звуковая карта", "lan": "Сетевая карта", "wifi": "Wi-Fi адаптер", "fan": "Корпусной вентилятор", "hub": "Контроллер вентиляторов", "paste": "Термопаста", "external": "Внешний диск", "ups": "ИБП"};
const categories={cpu:'Процессор',cooler:'Кулер процессора',motherboard:'Материнская плата',memory:'Оперативная память',storage:'Накопитель',gpu:'Видеокарта',case:'Корпус',psu:'Блок питания',...accessories};
let parts=[], selected={};try{selected=JSON.parse(localStorage.getItem('pcforge-build')||'{}')||{};}catch{}
function persist(){localStorage.setItem('pcforge-build',JSON.stringify(selected));}
function partLink(p){return `<a class="part" href="${e(p.page)}">${imageFor(p)}<span>${e(p.name)}</span></a>`;}
function add(p){selected[p.category]={id:p.id,quantity:1};persist();location.href='builder.html';}
function compareLink(p){
 return parts.some(x=>x.category===p.category&&x.id!==p.id)?`<a class="compare" href="benchmarks.html?id=${p.id}">Сравнить</a>`:'';
}
function filterMenu(field){
 const label=field.parentElement;
 const title=label.firstChild.textContent.trim();
 const box=document.createElement('div');
 box.className='filter-menu';
 const id='filter-'+field.name;
 box.innerHTML=`<label for="${id}">${e(title)}</label>
  <button type="button" class="filter-trigger" id="${id}" aria-haspopup="listbox" aria-controls="${id}-list" aria-expanded="false"></button>
  <div role="listbox" aria-label="${e(title)}" id="${id}-list" hidden></div>`;
 const button=$('button',box),list=$('[role=listbox]',box);
 const options=Array.from(field.options,(o,index)=>{
  const row=document.createElement('div');
  row.setAttribute('role','option');
  row.tabIndex=-1;
  row.textContent=o.text;
  row.onclick=()=>choose(index);
  list.append(row);
  return row;
 });
 label.replaceWith(box);
 field.hidden=true;
 box.prepend(field);
 function sync(){
  button.textContent=field.options[field.selectedIndex].text;
  options.forEach((row,i)=>row.setAttribute('aria-selected',String(i===field.selectedIndex)));
 }
 function close(){
  list.hidden=true;
  button.setAttribute('aria-expanded','false');
 }
 function open(){
  list.hidden=false;
  button.setAttribute('aria-expanded','true');
  options[field.selectedIndex].focus();
 }
 function choose(i){
  field.selectedIndex=i;
  sync();
  close();
  button.focus();
  field.dispatchEvent(new Event('change',{bubbles:true}));
 }
 button.onclick=()=>list.hidden?open():close();
 button.onkeydown=ev=>{
  if(['ArrowDown','ArrowUp'].includes(ev.key)){ev.preventDefault();open();}
 };
 list.onkeydown=ev=>{
  const i=options.indexOf(ev.target);
  const keys={ArrowDown:Math.min(options.length-1,i+1),ArrowUp:Math.max(i-1,0),Home:0,End:options.length-1};
  if(Object.hasOwn(keys,ev.key)){ev.preventDefault();options[keys[ev.key]].focus();}
  else if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();choose(i);}
  else if(ev.key==='Escape'){ev.preventDefault();close();button.focus();}
  else if(ev.key.length===1){
   const next=options.slice(i+1).concat(options.slice(0,i+1)).find(o=>o.textContent.toLowerCase().startsWith(ev.key.toLowerCase()));
   if(next){ev.preventDefault();next.focus();}
  }
 };
 document.addEventListener('pointerdown',ev=>{if(!box.contains(ev.target))close();});
 box.addEventListener('focusout',ev=>{if(!box.contains(ev.relatedTarget))close();});
 field.form.addEventListener('reset',()=>{close();setTimeout(sync,0);});
 sync();
}
function catalog(){const f=$('#filters'), search=$('.toolbar input'),sort=$('.toolbar select'),tbody=$('tbody'),cat=document.body.dataset.category; const source=parts.filter(p=>cat==='all'||p.category===cat); for(const b of [...new Set(source.map(p=>p.brand))].sort())f.elements.brand.add(new Option(b,b)); 
const category=f.elements.category;
if(category){
 for(const [k,v] of Object.entries(categories))category.add(new Option(v,k));
}
filterMenu(f.elements.brand);
if(category)filterMenu(category);
f.insertAdjacentHTML('afterbegin','<label class="compatible"><input type="checkbox" id="compatible"> Только совместимые</label>');
const tier=document.createElement('label');
tier.innerHTML='Сегмент<select name="tier"><option value="">Все</option><option>Бюджетный</option><option>Средний</option><option>Премиальный</option></select>';
if(source.some(p=>p.tier)){ $('.filter-actions',f).before(tier);filterMenu(f.elements.tier);}
$('.compatible',f).insertAdjacentHTML('afterend','<label class="compatible"><input type="checkbox" id="fav-only"> Только избранные</label>');
const prepare=specFilters(f,source,category);
f.addEventListener('input',render);
function render(){const max=f.elements.max.valueAsNumber,err=$('[data-error="max"]',f);if(!Number.isFinite(max)||max<0||max>10000000){err.textContent='Введите цену от 0 до 10 000 000';return;}err.textContent='';const min=f.elements.min.valueAsNumber||0;
if(min<0||min>max){err.textContent='Проверьте диапазон цен';return;}
const match=prepare();
let rows=source.filter(p=>p.price>=min&&match(p)&&(!$('#fav-only').checked||liked.has(p.id))&&(!f.elements.tier?.value||p.tier===f.elements.tier.value)&&(!$("#compatible").checked||!conflicts(p).length)&&p.price<=max&&(!f.elements.brand.value||p.brand===f.elements.brand.value)&&(!category?.value||p.category===category.value)&&`${p.name} ${p.spec} ${p.brand} ${p.label} ${p.sku} ${Object.values(p.attrs).join(" ")}`.toLowerCase().includes(search.value.trim().toLowerCase()));if(sort.value==='asc')rows.sort((a,b)=>a.price-b.price);if(sort.value==='desc')rows.sort((a,b)=>b.price-a.price);if(sort.value==='name')rows.sort((a,b)=>a.name.localeCompare(b.name));$('.toolbar h2').textContent='Найдено: '+rows.length;tbody.innerHTML=rows.map(p=>`<tr><td class="product-name"><div class="part-head">${partLink(p)}${heart(p)}</div>${notes(p)}</td>${category?`<td data-label="Категория">${e(p.label)}</td>`:''}<td data-label="Характеристики">${e(p.spec)}</td><td data-label="Цена"><strong>${money(p.price)}</strong></td><td><button data-add="${p.id}">Добавить</button>${compareLink(p)}</td></tr>`).join('')||`<tr><td colspan="${category?5:4}">Ничего не найдено</td></tr>`;}
f.addEventListener('submit',ev=>{ev.preventDefault();render();});f.addEventListener('change',render);f.addEventListener('reset',()=>setTimeout(()=>{search.value='';sort.value='id';render();},0));search.addEventListener('input',render);sort.addEventListener('change',render);tbody.addEventListener('click',ev=>{const b=ev.target.closest('[data-add]');if(b)add(parts.find(p=>p.id===Number(b.dataset.add)));});render();}
function items(){return Object.entries(selected).map(([k,v])=>({p:parts.find(p=>p.id===v.id&&p.category===k),quantity:1})).filter(x=>x.p);}
const presets=[[1,13,5,7,10,3,12,11],[15,14,5,7,9,4,12,11],[2,13,6,7,9,3,12,11]];
const byId=id=>parts.find(p=>p.id===Number(id));
const dataOf=p=>p?.attrs||{};
const fields=p=>Object.entries(p.attrs||{}).map(([k,v])=>`<dt>${e(k)}</dt><dd>${e(v)}</dd>`).join('');
const imageFor=(p,primary=false)=>`<img loading="${primary?"eager":"lazy"}" referrerpolicy="no-referrer" src="${e(p.photo||p.image)}" data-local="${e(p.image)}" alt="${e(p.name)}">`;
const heart=p=>`<button type="button" class="heart" data-fav="${p.id}" aria-pressed="${liked.has(p.id)}" aria-label="Избранное — ${e(p.name)}"><svg class="heart-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#heart-shape"/></svg></button>`;
let liked=new Set(),member=false,activeFav='';
function paintHearts(){
 $$('[data-fav]').forEach(b=>{
  const on=liked.has(+b.dataset.fav);
  b.setAttribute('aria-pressed',String(on));
  b.title=on?'Удалить из избранного':'В избранное';
 });
 $('#like-count').textContent=liked.size;
}
function drawFavorites(){
 const box=$('#favorites');if(!box)return;
 const list=parts.filter(p=>liked.has(p.id));
 const groups=Object.keys(categories).filter(k=>list.some(p=>p.category===k));
 if(!groups.includes(activeFav))activeFav='';
 const tab=(k,n)=>`<button type="button" data-tab="${k}" aria-pressed="${k===activeFav}">${categories[k]||'Все'} · ${n}</button>`;
 box.innerHTML=list.length?`<div class="fav-tabs">${tab('',list.length)}${groups.map(k=>tab(k,list.filter(p=>p.category===k).length)).join('')}</div>
 <div class="grid">${list.filter(p=>!activeFav||p.category===activeFav).map(p=>`<article class="card">${heart(p)}${partLink(p)}<p>${e(p.spec)}</p><strong>${money(p.price)}</strong><div class="actions"><button data-pick="${p.id}">В сборку</button>${compareLink(p)}</div></article>`).join('')}</div>`:
 '<div class="panel"><h2>Пока нет избранных товаров</h2><p>Нажмите <svg class="heart-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#heart-shape"/></svg> рядом с моделью в каталоге.</p><a class="button" href="catalog.html">Открыть каталог</a></div>';
 box.onclick=ev=>{
  const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.pick)add(byId(b.dataset.pick));
  if('tab' in b.dataset){activeFav=b.dataset.tab;drawFavorites();}
 };
}
async function setupHearts(){
 const key='pcforge-favorites';
 try{liked=new Set(JSON.parse(localStorage.getItem(key)||'[]').filter(id=>byId(id)));}catch{}
 try{
  const server=await api('favorites');
  member=true;
  const guest=[...liked].filter(id=>!server.includes(id));
  liked=new Set(server);
  for(const id of guest){await api('favorites/'+id,'PUT');liked.add(id);}
  localStorage.removeItem(key);
 }catch(err){
  if(err.status!==401)$('#favorite-error').textContent='Не удалось синхронизировать избранное.';
 }
 drawFavorites();paintHearts();
 document.addEventListener('click',async ev=>{
  const b=ev.target.closest('[data-fav]');if(!b||b.disabled)return;
  const id=+b.dataset.fav,on=liked.has(id);b.disabled=true;
  try{
   if(member)await api('favorites/'+id,on?'DELETE':'PUT');
   if(on)liked.delete(id);else liked.add(id);
   if(!member)localStorage.setItem(key,JSON.stringify([...liked]));
   $('#favorite-error').textContent='';
   drawFavorites();paintHearts();
   $('#fav-only')?.dispatchEvent(new Event('change',{bubbles:true}));
  }catch{ $('#favorite-error').textContent='Не удалось сохранить избранное. Обновите страницу.';}
  finally{b.disabled=false;}
 });
}
function check(list){
 const map=Object.fromEntries(list.map(x=>[x.p.category,x.p.attrs||{}]));
 const {cpu,motherboard:mb,memory,psu,cooler,gpu,case:box}=map;
 const watts=list.reduce((s,x)=>s+x.p.watts*x.quantity,0),issues=[],warnings=[];
 if(cpu&&mb&&cpu.Сокет!==mb.Сокет)issues.push('Сокеты процессора и платы не совпадают');
 if(cooler&&[cpu,mb].some(x=>x&&!cooler.Сокеты.split('/').includes(x.Сокет)))issues.push('Кулер не поддерживает выбранный сокет');
 if(memory&&mb){
  if(memory['Тип ОЗУ']!==mb['Тип ОЗУ'])issues.push('Тип памяти не подходит к плате');
  if(+memory.Планок>+mb['Слоты ОЗУ'])issues.push('Для памяти не хватает слотов: '+memory.Планок+' из '+mb['Слоты ОЗУ']);
 }
 if(box&&mb&&!box.Платы.split('/').includes(mb['Форм-фактор']))issues.push('Корпус не поддерживает плату '+mb['Форм-фактор']);
 function space(label,limit,size,reserve){
  const gap=limit-size;
  if(gap<0)issues.push(label+': не хватает '+(-gap)+' мм');
  else if(gap<reserve)warnings.push(label+': запас '+gap+' мм, желательно '+reserve+' мм');
 }
 if(box&&gpu)space('Видеокарта',box['Длина GPU до (мм)'],gpu['Длина (мм)'],10);
 if(box&&cooler)space('Кулер',box['Высота кулера до (мм)'],cooler['Высота (мм)'],5);
 if(psu){
  const capacity=+psu['Мощность (Вт)'];
  if(watts>capacity)issues.push('БП: не хватает '+(watts-capacity)+' Вт');
  else if(watts*1.25>capacity)warnings.push('Для запаса 25% нужен БП от '+Math.ceil(watts*1.25)+' Вт');
  if(gpu&&gpu.Питание!=='Нет'){
   const [n,pins]=gpu.Питание.split('×');
   if(+psu['PCIe '+pins+'-pin']<+n)issues.push('Для видеокарты нужны разъёмы '+gpu.Питание+' pin. Переходники не учитываются');
  }
 }
 return {watts,issues,warnings};
}
function differences(p){
 const rest=items().filter(x=>x.p.category!==p.category);
 const before=check(rest),next=check([...rest,{p,quantity:1}]);
 return {issues:next.issues.filter(x=>!before.issues.includes(x)),warnings:next.warnings.filter(x=>!before.warnings.includes(x))};
}
function conflicts(p){return differences(p).issues;}
function notes(p){
 const {issues,warnings}=differences(p);
 return `<small class="problem">${e(issues.join('. '))}</small><small class="caution">${e(warnings.join('. '))}</small>`;
}
function fitMessage(list){
 const {issues,warnings}=check(list);
 return [...issues.map(x=>'✕ '+x),...warnings.map(x=>'⚠ '+x)].join(' · ')||(list.length?'✓ По проверенным параметрам конфликтов нет':'Совместимость · Выберите комплектующие');
}
function specFilters(f,source,category){
 const target=document.createElement('div');
 target.className='facets';
 $('.filter-actions',f).before(target);
 function rebuild(){
  const rows=category?source.filter(p=>p.category===category.value):source;
  target.innerHTML='';
  if(!rows.length)return;
  for(const key of Object.keys(rows[0].attrs)){
   const vals=[...new Set(rows.flatMap(p=>p.attrs[key].split('/')))].sort((a,b)=>a.localeCompare(b,'ru',{numeric:true}));
   if(vals.length<2)continue;
   const d=document.createElement('details');
   d.innerHTML=`<summary>${e(key)}</summary>`+vals.map(v=>`<label><input type="checkbox" data-key="${e(key)}" value="${e(v)}"> ${e(v)}</label>`).join('');
   target.append(d);
  }
 }
 rebuild();
 category?.addEventListener('change',rebuild);
 f.addEventListener('reset',()=>setTimeout(rebuild,0));
 return ()=>{
  const filters=new Map();
  $$('input:checked',target).forEach(i=>{
   if(!filters.has(i.dataset.key))filters.set(i.dataset.key,[]);
   filters.get(i.dataset.key).push(i.value);
  });
  return p=>[...filters].every(([k,vals])=>vals.some(v=>p.attrs[k]?.split('/').includes(v)));
 };
}
function renderExample(){
 const output=$('#example-content');
 const index=Number(new URLSearchParams(location.search).get('id'))-1;
 const examples=[
  ['Базовая игровая сборка','Ryzen 5 7600 и GeForce RTX 4060 для игр в Full HD.'],
  ['Сборка для 1440p','Ryzen 7 7700 и Radeon RX 7700 XT для игр в разрешении 2560 × 1440.'],
  ['ПК для работы и игр','Core i5-14400F, 32 ГБ памяти и SSD на 1 ТБ для работы и игр.']
 ];
 if(!presets[index]){
  output.textContent='Такого примера нет. Выберите сборку из списка.';
  return;
 }
 const [name,description]=examples[index];
 const list=presets[index].map(byId);
 const total=list.reduce((sum,p)=>sum+p.price,0);
 const {watts,issues}=check(list.map(p=>({p,quantity:1})));
 $('h1').textContent=name;
 document.title=name+' — PCForge';
 output.innerHTML=`
 <div class="example-summary">
  <div><h2>Состав сборки</h2><p>${description}</p></div>
  <div><strong>${money(total)}</strong><small>Стоимость</small></div>
  <div><strong>${watts} Вт</strong><small>Расчётная мощность</small></div>
  <button type="button" id="save-example">Добавить в мои сборки</button>
 </div>
 <p id="example-status" role="status"></p>
 <ul class="example-parts">${list.map(p=>`<li>
  <span>${e(p.label)}</span>
  <div>${partLink(p)}<small>${e(p.spec)}</small></div>
  <strong>${money(p.price)}</strong>
 </li>`).join('')}</ul>
 <p class="muted">${e(fitMessage(list.map(p=>({p,quantity:1}))))}</p>
 `;
 const action=$('#save-example');
 const message=$('#example-status');
 const id=String(index+1);
 async function save(){
  if(action.disabled)return;
  action.disabled=true;
  action.textContent='Сохранение…';
  message.textContent='';
  try{
   const saved=await api('builds');
   const exists=saved.some(b=>b.name===name && b.items.length===list.length &&
    list.every(p=>b.items.some(x=>x.id===p.id && x.quantity===1)));
   if(!exists)await api('builds','POST',{name,items:list.map(p=>({id:p.id,quantity:1}))});
   action.textContent='✓ В моих сборках';
   message.innerHTML='<a href="account.html">Перейти в мои сборки →</a>';
  }catch(err){
   if(err.status===401){
    try{sessionStorage.setItem('save-example',id);}catch{}
    location.href='login.html?next=example&id='+id;
    return;
   }
   message.textContent='Не удалось сохранить сборку. Попробуйте ещё раз.';
   action.disabled=false;
   action.textContent='Добавить в мои сборки';
  }
 }
 action.onclick=save;
 if(new URLSearchParams(location.search).get('resume')==='1'){
  history.replaceState(null,'','example.html?id='+id);
  try{
   if(sessionStorage.getItem('save-example')===id){
    sessionStorage.removeItem('save-example');
    save();
   }
  }catch{}
 }
}
function extra(){
 if($('#example'))return renderExample();
 $$('.guide').forEach((el,i)=>{
 const list=presets[i].map(byId);
 $('strong',el).textContent=money(list.reduce((s,p)=>s+p.price,0))+'  ·  '+list.reduce((s,p)=>s+p.watts,0)+' Вт';
 });
 const group=$('#group');
 if(!group)return;
 const q=new URLSearchParams(location.search);
 for(const [k,v] of Object.entries(categories))if(parts.filter(p=>p.category===k).length>1)group.add(new Option(v,k));
 const start=byId(q.get('id'));
 if(start&&[...group.options].some(o=>o.value===start.category))group.value=start.category;
 function draw(first){
 const list=parts.filter(p=>p.category===group.value);
 const options=list.map(p=>new Option(p.name,p.id).outerHTML).join('');
 $('#compare').innerHTML=[1,2].map(n=>`<article><select aria-label="Модель ${n}">${options}</select><section></section></article>`).join('');
 const selectors=$$('#compare select');
 selectors[0].value=first?.id||list[0].id;
 selectors[1].value=list.find(p=>p.id!=selectors[0].value).id;
 function update(){
 const prices=selectors.map(s=>byId(s.value).price);
 selectors.forEach((s,i)=>{
 const p=byId(s.value),delta=p.price-Math.min(...prices);
 for(const o of s.options)o.disabled=o.value===selectors[1-i].value;
 s.nextElementSibling.innerHTML=`<a href="${p.page}">${imageFor(p)}</a><h2>${money(p.price)}</h2><small>${delta?'Дороже на '+money(delta):prices[0]===prices[1]?'Одинаковая цена':'Лучшая цена из двух'}</small><p>${e(p.spec)}</p><p>Нагрузка на БП · ${p.watts} Вт</p><button>В сборку</button>${heart(p)}<dl class="props">${fields(p)}</dl>${notes(p)}`;
 $('button',s.parentElement).onclick=()=>add(p);
 });
 }
 selectors.forEach(s=>s.onchange=update);update();
 }
 group.onchange=()=>draw();draw(start?.category===group.value?start:null);
}
function builder(){
 const q=new URLSearchParams(location.search);
 if(q.has('preset')){
  location.replace('example.html?id='+encodeURIComponent(q.get('preset')));
  return;
 }
 const code=q.get('list');
 const notice=$('#notice');
 if(code){
 const incoming={};
 const tokens=code.split('.');
 const valid=tokens.length<=Object.keys(categories).length&&tokens.every(t=>{
 if(!/^\d{1,4}(-([1-9]|10))?$/.test(t))return false;
 const [id,n]=t.split('-'),p=byId(id);
 if(!p||incoming[p.category])return false;
 incoming[p.category]={id:p.id,quantity:1};return true;
 });
 if(!valid)notice.textContent='Некорректная ссылка. Текущая сборка сохранена.';
 else if(!items().length||confirm('Заменить текущую сборку выбранной конфигурацией?')){selected=incoming;persist();}
 history.replaceState(null,'','builder.html');
 }
 const tbody=$('.assembly tbody'),status=$('#build-status');
 let total=0;
 function render(){
 const list=items();
 total=list.reduce((s,x)=>s+x.p.price*x.quantity,0);
 const {watts,issues}=check(list);
 tbody.innerHTML=Object.entries(categories).map(([k,label])=>{
 const x=list.find(x=>x.p.category===k),link='choose-'+k+'.html';
 if(!x&&accessories[k])return "";
 const title=`<th scope="row"><a href="${link}">${label}</a></th>`;
 if(!x)return `<tr>${title}<td colspan="3"><a class="button" href="${link}">＋ Выбрать</a></td></tr>`;
 return `<tr class="chosen">${title}<td>${partLink(x.p)}</td><td><b>${money(x.p.price*x.quantity)}</b></td><td><button class="remove" data-remove="${k}" aria-label="Удалить: ${label}">×</button></td></tr>`;
 }).join('');
 $('.total strong').textContent=money(total);
 $('.picker-address strong').textContent='Моя сборка · '+money(total);
 const bar=$('.picker-status span');
 bar.textContent=fitMessage(list);
 bar.classList.toggle('caution-bar',!issues.length&&!!check(list).warnings.length);
 bar.classList.toggle('warning',!!issues.length);
 $('.picker-status span:last-child').textContent='ϟ  Расчётная мощность · '+watts+' Вт';
 $('#rate-status').textContent=status.textContent='';
 }
 $('#pdf').onclick=async()=>{
  if(!items().length){notice.textContent='Сначала выберите комплектующие';return;}
  try{if(!await exportPDF(items()))return;notice.textContent='PDF подготовлен';}catch{notice.textContent='Не удалось создать PDF. Попробуйте ещё раз.';}
 };
 $('#share').onclick=async()=>{
 if(!items().length){notice.textContent='Сначала выберите комплектующие';return;}
 const url=new URL('builder.html',location.href);
 url.searchParams.set('list',items().map(x=>x.p.id).join('.'));
 try{await navigator.clipboard.writeText(url.href);notice.textContent='Ссылка скопирована. Она работает там, где доступен этот сервер.';}
 catch{prompt('Скопируйте ссылку',url.href);}
 };
tbody.addEventListener('click',ev=>{const k=ev.target.dataset.remove;if(k){delete selected[k];persist();notice.textContent="";render();}});$('#clear-build').onclick=()=>{if(!confirm('Очистить текущую сборку?'))return;selected={};persist();notice.textContent="";render();};$('#copy-build').onclick=async()=>{try{await navigator.clipboard.writeText(items().map(x=>`${x.p.name}`).join('\n')+'\nИтого: '+money(total));status.textContent='Список скопирован';}catch{status.textContent='Не удалось скопировать список';}};$('#save-build').onclick=async()=>{if(!items().length){status.textContent='Добавьте комплектующие';return;}try{await api('me');}catch(err){if(err.status===401){location.href='login.html?next=builder';return;}status.textContent=err.message;return;}const name=prompt('Название сборки','Моя сборка');if(!name?.trim())return;try{await api('builds','POST',{name:name.trim(),items:items().map(x=>({id:x.p.id,quantity:x.quantity}))});status.textContent='Сборка сохранена в личном кабинете';}catch(err){status.textContent=err.message;if(err.status===401){const a=document.createElement('a');a.href='login.html?next=builder';a.textContent=' — Войти';status.append(a);}}};$('#rate').onclick=async()=>{const out=$('#rate-status');out.textContent='Загрузка курса валют…';try{const r=await fetch('https://www.cbr-xml-daily.ru/daily_json.js',{signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error();const j=await r.json(),rate=j.Valute.USD.Value/j.Valute.USD.Nominal;if(!Number.isFinite(rate)||rate<=0)throw Error();out.textContent=`Примерно $${(total/rate).toFixed(2)} · курс ${rate.toFixed(2)} ₽ за USD (${String(j.Date).slice(0,10)})`; }catch{out.textContent='Курс недоступен. Сборка и цены в рублях продолжают работать.';}};render();}
function validate(f){const d=Object.fromEntries(new FormData(f));let valid=true;for(const [k,v] of Object.entries(d)){let msg='';if(k==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()))msg='Введите корректный email';if(k==='name'&&(v.trim().length<2||v.length>80))msg='Имя: от 2 до 80 символов';if(k==='password'&&(v.length<8||v.length>128))msg='Пароль: от 8 до 128 символов';if(k==='message'&&(v.trim().length<10||v.length>2000))msg='Сообщение: от 10 до 2000 символов';const el=$(`[data-error="${k}"]`,f);if(el)el.textContent=msg;f.elements[k].setAttribute('aria-invalid',String(!!msg));if(msg)valid=false;}return valid?d:null;}
function form(id,endpoint,success){const f=$(id);if(!f)return;f.addEventListener('submit',async ev=>{ev.preventDefault();const d=validate(f);if(!d)return;const out=$('[role="status"]',f);out.textContent='Отправка…';try{await api(endpoint,'POST',d);f.reset();out.textContent='Готово';await success(out);}catch(err){out.textContent=err.message;}});}
async function account(){const out=$('#account-status');async function refresh(){try{const u=await api('me');$('#auth').hidden=true;$('#profile').hidden=false;$('#profile-name').textContent='Здравствуйте, '+u.name;const builds=await api('builds');$('#saved-builds').innerHTML=builds.map(b=>`<article class="panel"><h3>${e(b.name)}</h3><p>${b.items.map(x=>e(parts.find(p=>p.id===x.id)?.name||'Товар')+(x.quantity>1?' × '+x.quantity:'')).join(' · ')}</p><strong>${money(b.items.reduce((s,x)=>s+(parts.find(p=>p.id===x.id)?.price||0)*x.quantity,0))}</strong><div class="actions"> ${b.items.length?`<button data-load="${b.id}">Открыть</button>`:'В этой сборке нет доступных компонентов'}<button data-delete="${b.id}">Удалить</button></div></article>`).join('')||'<div class="panel"><p>Сохранённых сборок пока нет.</p><a class="button" href="builder.html">Начать сборку</a></div>';$('#saved-builds').onclick=async ev=>{try{if(ev.target.dataset.load){const b=builds.find(x=>x.id===Number(ev.target.dataset.load));selected={};for(const x of b.items){const p=parts.find(p=>p.id===x.id);if(p)selected[p.category]=x;}persist();location.href='builder.html';}if(ev.target.dataset.delete){if(!confirm('Удалить сохранённую сборку?'))return;await api('builds/'+ev.target.dataset.delete,'DELETE');await refresh();}}catch(err){out.textContent=err.message;}};}catch(err){if(err.status===401){$('#auth').hidden=false;$('#profile').hidden=true;}else out.textContent=err.message;}}
form('#login','login',refresh);form('#register','register',async out=>{out.textContent='Аккаунт создан. Теперь войдите.';});$('#logout').onclick=async()=>{try{await api('logout','POST');location.href='login.html';}catch(err){out.textContent=err.message;}};await refresh();}
async function authNav(){try{const u=await api('me');$('#user-nav').innerHTML=`<a href="account.html">Мои сборки · ${e(u.name)}</a>`;if(document.body.dataset.auth)location.replace(authRoute().target);}catch{}}
function authRoute(){
 const q=new URLSearchParams(location.search);
 const id=q.get('id');
 if(q.get('next')==='example' && /^[1-9]\d*$/.test(id) && presets[Number(id)-1]){
  return {query:'?next=example&id='+id,target:'example.html?id='+id+'&resume=1'};
 }
 if(q.get('next')==='builder')return {query:'?next=builder',target:'builder.html'};
 return {query:'',target:'account.html'};
}
function authPages(){
 const mode=document.body.dataset.auth;
 if(!mode)return;
 const {query,target}=authRoute();
 const switchLink=$('.auth-switch a');
 if(switchLink)switchLink.href+=query;
 form('#login','login',async()=>{location.replace(target);});
 form('#register','register',async()=>{location.replace('login.html'+query+(query?'&':'?')+'created=1');});
 const created=new URLSearchParams(location.search).has('created');
 if(mode==='login'&&(created||query.includes('example'))){
  const msg=(created?'Аккаунт создан. ':'')+(query.includes('example')?'Войдите, чтобы сохранить пример в своих сборках.':'Войдите с вашим email и паролем.');
  $('.auth-card').insertAdjacentHTML('afterbegin','<p class="notice" role="status">'+msg+'</p>');
 }
}
async function main(){authPages();authNav();form('#feedback','feedback',async out=>{out.textContent='Сообщение сохранено. Спасибо!';});try{parts=await api('products');await setupHearts();if(document.body.dataset.category)catalog();extra();if($('.assembly'))builder();if($('#auth'))await account();if($('#popular'))$('#popular').innerHTML=[1,3,5,7,9,12].map(id=>parts.find(p=>p.id===id)).filter(Boolean).map(p=>`<article class="card">${heart(p)}${partLink(p)}<p>${e(p.spec)}</p><strong>${money(p.price)}</strong></article>`).join('');if(document.body.dataset.product){const p=await api('products/'+document.body.dataset.product);$('h1').textContent=p.name;document.title=p.name+' — PCForge';$('.detail').innerHTML=`<div>${imageFor(p,true)}<p class="muted">Фото для ориентира. Перед покупкой уточните ревизию и комплектацию.</p>${p.source?`<a href="${e(p.source)}" rel="noopener noreferrer" target="_blank">Источник фото ↗</a>`:''}</div><section><h2>${money(p.price)}</h2><div class="actions"><button id="add-product">Добавить в сборку</button>${heart(p)}${compareLink(p)}</div>${notes(p)}<h2>Характеристики</h2><dl class="props"><dt>Категория</dt><dd>${e(p.label)}</dd>${p.tier?`<dt>Сегмент</dt><dd>${p.tier}</dd>`:''}${p.sku?`<dt>Артикул</dt><dd>${e(p.sku)}</dd>`:''}${fields(p)}</dl></section>`;$('#add-product').onclick=()=>add(p);}}catch(err){const p=document.createElement('p');p.className='error wrap';p.textContent='Не удалось загрузить данные. Запустите сервер PCForge и обновите страницу.';$('main').prepend(p);}}
document.addEventListener('error',ev=>{
 const el=ev.target;
 if(el.dataset?.local && el.getAttribute('src')!==el.dataset.local){const fallback=el.dataset.local;delete el.dataset.local;el.src=fallback;}
},true);
$('.mobile').onclick=()=>{
 const open=$('.forge-header').classList.toggle('expanded');
 $('.mobile').setAttribute('aria-expanded',String(open));
};
window.addEventListener('pageshow',ev=>{if(ev.persisted)location.reload()});
main();
