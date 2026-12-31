'use strict';
const $=s=>document.querySelector(s);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fold=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().trim().replace(/\s+/g,' ');
const displayNum=n=>n.toLocaleString('vi-VN');
const valueLabel=n=>n>0?'<strong class="price">'+displayNum(n)+' ₫</strong>':'';
const paths={
 flood:'M3 4h18v12H3zM6 7h12v6H6zm6 9v4m-5 1h10',
 street:'M6 22V5l4-2h10v4H10L6 9m7 1-2 4m6-4 2 4M3 22h6',
 integrated:'M8 2h8l1 14H7zM9 6h6m-5 4h4m-2 6v6',
 ufo:'M2 12a10 4 0 1 0 20 0 10 4 0 1 0-20 0M5 9l2-4h10l2 4m-7 7v5m-3 0h6',
 compare:'M12 3v18M3 6h5v12H3zM16 6h5v12h-5z',

 search:'M20.5 20.5l-5-5 M17.5 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
 heart:'M12 21S2 15.3 2 8.8c0-5.6 6.4-7.3 10-2.9 3.6-4.4 10-2.7 10 2.9C22 15.3 12 21 12 21Z',
 bag:'M4 7h16l1 14H3L4 7Zm4 2V6a4 4 0 0 1 8 0v3',
 up:'M12 20V4m-7 7 7-7 7 7',down:'M12 4v16m-7-7 7 7 7-7',chevron:'m6 9 6 6 6-6',left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',close:'M5 5l14 14M19 5 5 19',check:'m4 12 5 5L20 6',
 copy:'M8 8h13v13H8zM4 16H3V3h13v1',share:'M7 12H5v9h14v-9h-2M12 15V2M7 7l5-5 5 5',trash:'M3 6h18M6 6l1 15h10l1-15M10 6V3h4v3M10 10v7m4-7v7',
 menu:'M3 5h18M3 12h18M3 19h18',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 list:'M3 5h2M9 5h12M3 12h2M9 12h12M3 19h2M9 19h12',sort:'M7 20V4l-4 4m14-4v16l4-4M7 4l4 4m6 12-4-4',
 filter:'M3 7h4m4 0h10M3 17h10m4 0h4M7 4v6h4V4zM13 14v6h4v-6z',
 pendant:'M12 2v5M3 16a9 9 0 0 1 18 0H3Zm6 3q3 4 6 0',
 chandelier:'M12 2v16M4 10v4q0 3 8 3t8-3v-4M2 7h4m-2 0V4m14 3h4m-2 0V4M8 11h8m-4 7v3',
 ceiling:'M2 5h20M4 8h16v4H4zM8 12a4 4 0 0 0 8 0M12 19v2m-6-5-2 2m14-2 2 2',

 lamp:'M8 3h8l4 11H4L8 3Zm4 11v7m-5 0h10m-2-7v3',wall:'M5 3v18m0-9h5m2-6h7l1 12H11z',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 gate:'M12 2v2L3 9h18l-9-5M6 9v9h12V9M4 21h16m-10-9v3m4-3v3',
 photo:'M3 4h18v16H3zM3 17l5-5 4 4 3-3 6 6M16 9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
 edit:'m4 16-1 5 5-1L21 7l-4-4ZM14 6l4 4',lock:'M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4M12 14v3'
};
function ico(id){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[id]+'"/></svg>'}
document.querySelectorAll('[data-ico]').forEach(el=>el.outerHTML=ico(el.dataset.ico));
let timer;
function toast(message){clearTimeout(timer);$('#toast').textContent=message;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,3000)}
async function json(path){const res=await fetch(path);if(!res.ok)throw Error('Không tải được '+path);return res.json()}
const manifest=json('anh.json').catch(()=>null);
const thumbs=new Map(),pending=new Map(),packs=new Map();
function picture(ref,name='',kind='small'){
 if(ref==null)return '<span class="noimage">'+ico('photo')+'Đang cập nhật ảnh</span>';
 return '<img alt="'+esc(name)+'" data-ref="'+esc(ref)+'" data-kind="'+kind+'" decoding="async">';
}
async function readPack(file,start,len,whole){
 if(packs.has(file))return (await packs.get(file)).slice(start,start+len);
 const promise=fetch(file,whole?{}:{headers:{Range:'bytes='+start+'-'+(start+len-1)}}).then(async r=>{
  if(!r.ok)throw Error('Ảnh chưa tải được');
  const b=await r.blob();
  if(r.status===206)return b;
  if(!whole){packs.set(file,Promise.resolve(b));if(packs.size>12)packs.delete(packs.keys().next().value)}
  return b
 });
 if(whole){packs.set(file,promise);if(packs.size>12)packs.delete(packs.keys().next().value)}
 try{const b=await promise;return b.size===len?b:b.slice(start,start+len)}catch(err){packs.delete(file);throw err}
}
async function photoURL(ref,big=false){
 if(/^sp-[0-9a-f-]+\.webp$/.test(ref))return ref;
 const m=(await manifest)?.[+ref];if(!m)throw Error('Ảnh chưa sẵn sàng');
 const full=big&&m.length===6,key=(full?'p':'t')+ref;
 if(thumbs.has(key))return thumbs.get(key);
 if(pending.has(key))return pending.get(key);
 const [f,pos,n]=full?m.slice(3):m;
 const task=readPack((full?'p':'t')+f+'.bin',pos,n,!full).then(async bytes=>{
  if(bytes.size!==n||await bytes.slice(8,12).text()!=='WEBP')throw Error('Ảnh không hợp lệ');
  const url=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));
  thumbs.set(key,url);
  if(thumbs.size>380){const old=thumbs.keys().next().value;URL.revokeObjectURL(thumbs.get(old));thumbs.delete(old)}
  return url
 }).finally(()=>pending.delete(key));
 pending.set(key,task);return task
}
async function loadPic(img){
 const {ref,kind}=img.dataset;
 try{
  img.src=await photoURL(ref);
  if(kind==='full'&&img.isConnected){const big=await photoURL(ref,true);if(img.isConnected)img.src=big}
 }catch(e){if(!img.src&&img.isConnected){let b=document.createElement('button');b.type='button';b.className='retry';b.textContent='Tải lại ảnh';b.onclick=e=>{e.stopPropagation();b.replaceWith(img);loadPic(img)};img.replaceWith(b)}}
}
const lazy=new IntersectionObserver(rows=>rows.forEach(r=>{if(r.isIntersecting){lazy.unobserve(r.target);if(r.target.isConnected)loadPic(r.target)}}),{rootMargin:'320px 0px'});
function hydrate(root){for(const img of root.querySelectorAll('img[data-ref]:not([data-ready])')){img.dataset.ready='1';lazy.observe(img)}}
function dropImages(root){root.querySelectorAll('img[data-ref]').forEach(img=>lazy.unobserve(img))}
function signature(p){return fold(p.category)+'|'+(p.code?'c'+fold(p.code).replace(/\s+/g,''):'n'+fold(p.name))}
function findMatch(p,q){const f=fold([p.code,p.name,p.category,p.spec].join(' '));return matchText(f,q)}
function matchText(f,q){return !q||q.split(' ').every(t=>f.includes(t)||f.replace(/[\s.-]/g,'').includes(t.replace(/[\s.-]/g,'')))}

