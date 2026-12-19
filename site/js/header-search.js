(()=>{'use strict';const menu=document.querySelector('.forge-dropdown'),toggle=document.querySelector('.forge-toggle'),panel=document.querySelector('.forge-search'),search=document.querySelector('.forge-search-toggle'),input=document.querySelector('#forge-query'),results=document.querySelector('#forge-results');if(!menu)return;let data=null;function show(el,btn,on){el.hidden=!on;btn.setAttribute('aria-expanded',String(on));}const host=toggle.parentElement;
const mobile=document.querySelector('.mobile');
function closeMenu(){
 show(menu,toggle,false);
}
toggle.addEventListener('click',()=>{
 show(panel,search,false);
 show(menu,toggle,menu.hidden);
});
mobile.addEventListener('click',()=>{closeMenu();show(panel,search,false);});
window.matchMedia('(max-width:980px)').addEventListener('change',()=>{closeMenu();show(panel,search,false);});
document.addEventListener('focusin',ev=>{
 if(!host.contains(ev.target))closeMenu();
 if(!panel.contains(ev.target)&&ev.target!==search)show(panel,search,false);
});
search.onclick=()=>{closeMenu();show(panel,search,panel.hidden);if(!panel.hidden){input.focus();render();}};document.addEventListener('click',e=>{if(!e.target.closest('.forge-menu'))closeMenu();if(!e.target.closest('.forge-search,.forge-search-toggle'))show(panel,search,false);});document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!panel.hidden){show(panel,search,false);search.focus();}if(!menu.hidden){closeMenu();toggle.focus();}}});async function render(){try{if(!data){const r=await fetch('/api/products',{cache:'no-store'});if(!r.ok)throw Error();data=await r.json();}const q=input.value.trim().toLowerCase().split(/\s+/);const found=data.filter(p=>q.every(t=>[p.name,p.brand,p.label,p.spec,p.sku].join(' ').toLowerCase().includes(t)));results.replaceChildren();if(!found.length){results.textContent='Ничего не найдено';return;}for(const p of found){const a=document.createElement('a');a.className='forge-result';a.href=p.page;const im=document.createElement('img');im.referrerPolicy='no-referrer';im.dataset.local=p.image;im.src=p.photo||p.image;im.alt='';const span=document.createElement('span');span.textContent=p.name;const small=document.createElement('small');small.textContent=p.label;span.append(small);const price=document.createElement('strong');price.textContent=new Intl.NumberFormat('ru-RU').format(p.price)+' ₽';a.append(im,span,price);results.append(a);}}catch{results.textContent='Не удалось загрузить каталог. Попробуйте ещё раз.';}}input.addEventListener('input',render);})();
