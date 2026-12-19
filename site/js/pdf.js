'use strict';
// PDF 1.4 with one high-resolution JPEG per A4 sheet.
function sheetsToPDF(images){
 const encoder=new TextEncoder(), chunks=[], offsets=[0];
 let size=0;
 function write(v){const bytes=typeof v==='string'?encoder.encode(v):v;chunks.push(bytes);size+=bytes.length;}
 function obj(n,body,bin){
  offsets[n]=size;write(n+' 0 obj\n'+body);
  if(bin){write('\nstream\n');write(bin);write('\nendstream');}
  write('\nendobj\n');
 }
 write('%PDF-1.4\n%âãÏÓ\n');
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
 obj(2,'<< /Type /Pages /Count '+images.length+' /Kids ['+images.map((_,i)=>(3+3*i)+' 0 R').join(' ')+'] >>');
 images.forEach((bytes,i)=>{
  const n=3+i*3;
  obj(n,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im ${n+1} 0 R >> >> /Contents ${n+2} 0 R >>`);
  obj(n+1,`<< /Type /XObject /Subtype /Image /Width 1654 /Height 2339 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>`,bytes);
  const commands=encoder.encode('q 595 0 0 842 0 0 cm /Im Do Q');
  obj(n+2,`<< /Length ${commands.length} >>`,commands);
 });
 const pos=size;
 write('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
 offsets.slice(1).forEach(n=>write(String(n).padStart(10,'0')+' 00000 n \n'));
 write(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${pos}\n%%EOF\n`);
 return new Blob(chunks,{type:'application/pdf'});
}
async function exportPDF(list){
 const name=prompt('Название сборки для PDF','Моя сборка');
 if(name===null)return;
 await document.fonts.ready;
 const images=[], report=check(list),sum=list.reduce((s,x)=>s+x.p.price*x.quantity,0);
 const warnings=[...report.issues,...report.warnings];
 const link=new URL('builder.html',['localhost','127.0.0.1','[::1]'].includes(location.hostname)?'https://pcforge-builder-voenmeh.pages.dev/':location.href);
 link.searchParams.set('list',list.map(x=>x.p.id).join('.'));
 const qr=new ForgeQR(8,1);qr.addData(link.href);qr.make();
 const logo=new Image();logo.src='images/PCForge-Montserrat.svg';await logo.decode();
 const canvas=document.createElement('canvas');canvas.width=1654;canvas.height=2339;
 const c=canvas.getContext('2d');
 function text(t,x,y,size=30,bold=false,max=1400,right=false,color='#252421'){
  c.fillStyle=color;c.textAlign=right?'right':'left';c.font=(bold?'700 ':'400 ')+size+'px Montserrat, sans-serif';
  c.fillText(t,x,y,max);
 }
 const per=10,pages=Math.ceil(list.length/per);
 for(let i=0;i<pages;i++){
  c.fillStyle='white';c.fillRect(0,0,1654,2339);
  c.fillStyle='#1c1b19';c.fillRect(0,0,1654,165);
  c.drawImage(logo,90,32,440,100);
  text(new Date().toLocaleDateString('ru-RU')+'    /    '+(i+1)+' из '+pages,1560,100,29,false,710,true,'white');
  text((name.trim()||'Моя сборка').slice(0,65),90,270,54,true,1080);
  text(money(sum)+'   ·   '+report.watts+' Вт',90,348,41,true);
  text('Ориентировочная стоимость и расчётная мощность',90,399,27);
  c.fillStyle='black';
  for(let y=0;y<49;y++)for(let x=0;x<49;x++)if(qr.isDark(y,x))c.fillRect(1280+x*5,215+y*5,5,5);
  text('Компонент',90,540,27,true);text('Модель и артикул',525,540,27,true);text('Цена',1560,540,27,true,200,true);
  list.slice(i*per,(i+1)*per).forEach(({p},j)=>{
   const y=575+j*119;
   if(j%2===0){c.fillStyle='#f5f3ee';c.fillRect(75,y,1500,119);}
   text(p.label,90,y+49,28,false,400);
   text(p.name,525,y+49,29,true,790);
   text([p.sku,p.spec].filter(Boolean).join(' · '),525,y+91,24,false,790);
   text(money(p.price),1560,y+49,29,true,226,true);
  });
  text(warnings.length?'Проверьте совместимость':'По проверенным параметрам конфликтов нет',90,1840,32,true);
  warnings.slice(0,8).forEach((w,j)=>text('• '+w,90,1893+j*37,26,false,1460));
  text('Перед покупкой уточните цены, ревизии и комплектацию у продавца.',90,2230,26);
  text('QR-код открывает сборку на '+link.host,90,2272,25);
  images.push(Uint8Array.from(atob(canvas.toDataURL('image/jpeg',.95).split(',')[1]),ch=>ch.charCodeAt(0)));
 }
 const a=document.createElement('a');a.href=URL.createObjectURL(sheetsToPDF(images));a.download='PCForge.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
 return true;
}
