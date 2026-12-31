'use strict';
const pop=$('#popup'),area=$('#items'),statusBox=$('#status');
const get=k=>{try{return JSON.parse(localStorage.getItem('solar-lighting-'+k))}catch{return null}};
const put=(k,v)=>{try{localStorage.setItem('solar-lighting-'+k,JSON.stringify(v))}catch{}};
const fmt=displayNum;
const callLink=$('header .call').outerHTML;
const chatLink=$('body > .chat-link').outerHTML;
let items=[],byId=new Map(),byRow=new Map(),visible=[],offset=0,filter='',favorite=false,query='',loaded=false;
let chosen={},liked=new Set(),current=null,photo=0,view=get('view')==='list'?'list':'grid',criteria={};
const closeBtn='<button class="icon x" aria-label="Đóng" data-do="close">'+ico('close')+'</button>';
const sourceLink=p=>location.origin+location.pathname+'#mau/'+p.id;
const cash=p=>p.price?fmt(p.price)+' ₫':'Hỏi giá';
const retailPrice=p=>'<strong class="price">'+cash(p)+'</strong>';
const keyText=s=>fold(s).replace(/[_.,\s-]/g,'');
const labels={'Đèn pha NLMT':'Đèn pha','Liền thể NLMT':'Liền thể','Bàn chải NLMT':'Bàn chải','UFO NLMT':'UFO','Trụ cổng':'Trụ cổng'};
const shortType=p=>Object.hasOwn(labels,p.category)?labels[p.category]:p.category;
const fields={band:'Khoảng giá',power:'Công suất',battery:'Dung lượng pin',material:'Chất liệu'};
const ranges=['Dưới 500.000đ','500.000đ đến dưới 1 triệu','1 triệu đến dưới 1,5 triệu','Từ 1,5 triệu','Hỏi giá'];
let cats=[],options={};
function prepare(list){
 const byPhoto=new Map();
 byId.clear();byRow.clear();
 for(const p of list){
  const spec=p.spec||'',s=fold(spec),title=p.name+' '+(p.code||'');
  const watts=title.match(/(\d{2,4})\s*w\b/i)?.[1];
  p.power=watts?watts+' W':'';
  const mah=s.match(/(\d{1,3}[., ]?\d{3})\s*mah\b/)?.[1];
  p.battery=mah?fmt(Number(mah.replace(/\D/g,'')))+' mAh':'';
  p.material=s.includes('nhom duc')?'Nhôm đúc':s.includes('nhom')?'Nhôm':/\babs\b/.test(s)?'Nhựa ABS':'';
  p.dur=spec.match(/Thời gian (?:sử dụng|chiếu sáng|sáng)\s*[:;]?\s*([\d\s–-]+[hH])/i)?.[1]||'';
  p.charge=spec.match(/Thời gian sạc\s*[:;]?\s*([\d\s–-]+[hH])/i)?.[1]||'';
  p.ip=s.match(/\bip\s*\d{2}\b/i)?.[0].toUpperCase().replace(/\s/g,'')||'';
  p.rating=p.ip&&s.includes('lo moi, theo xac nhan cua cua hang')?p.ip+' (lô mới)':p.ip;
  p.size=spec.match(/Kích thước(?: thân đèn| đèn)?\s*[:;]?\s*([0-9][^\n]*)/i)?.[1]?.trim()||'';
  p.panel=spec.match(/(?:Kích thước (?:tấm pin|bảng NLMT)|Bảng điều khiển NLMT)\s*[:;]?\s*([0-9][^\n]*)/i)?.[1]?.trim()||'';
  p.label=p.name.replace(/\s*·\s*Pin .+$/i,'').replace(/ · \d+ (?:×|cm).*/,'');
  p.band=ranges[!p.price?4:p.price<500000?0:p.price<1000000?1:p.price<1500000?2:3];
  p.brief=p.category==='Trụ cổng'?(p.size||'Trụ cổng'):[p.battery||p.material||shortType(p),p.rating].filter(Boolean).join(' · ');
  p.lookup=fold([title,p.category,p.spec,p.power,p.battery,p.material,p.brief,'đèn năng lượng mặt trời NLMT'].join(' ')).replaceAll('×','x');
  p.flat=keyText(p.lookup);
  byId.set(p.id,p);
  const k=p.code?signature(p):p.category+'|'+(p.photos[0]??p.id);
  if(!byPhoto.has(k))byPhoto.set(k,[]);
  byPhoto.get(k).push(p);byRow.set(p.id,byPhoto.get(k))
 }
 for(const list of byPhoto.values())list.sort((a,b)=>a.name.localeCompare(b.name,'vi',{numeric:true}));
 const categories=new Set(list.map(p=>p.category));
 cats=['',...new Set([...Object.keys(labels).filter(k=>categories.has(k)),...categories])];
 for(const k of Object.keys(fields)){
  const distinct=[...new Set(list.map(p=>p[k]).filter(Boolean))];
  options[k]=k==='band'?ranges.filter(r=>distinct.includes(r)):distinct.sort((a,b)=>a.localeCompare(b,'vi',{numeric:true}))
 }
}
function buttons(){
 $('#count').textContent=Object.keys(chosen).length;
 $('#saved').textContent=liked.size;$('#saved').hidden=!liked.size;
 $('#like').setAttribute('aria-pressed',String(favorite))
}
function rowMatches(p,selected){
 return (!favorite||liked.has(p.id))&&(!filter||p.category===filter)&&Object.keys(selected).every(k=>!selected[k]||selected[k]===p[k])&&(!query||query.split(' ').every(q=>p.lookup.includes(q)||p.flat.includes(keyText(q))))
}
function selectRows(){
 const a=items.filter(p=>rowMatches(p,criteria)),order=$('#order').selectedIndex;
 if(order===1||order===2)a.sort((a,b)=>!a.price-!b.price||(order===1?1:-1)*((a.price||0)-(b.price||0)));
 if(order===3)a.sort((a,b)=>a.label.localeCompare(b.label,'vi',{numeric:true}));
 if(order===4)a.sort((a,b)=>(b.updated||0)-(a.updated||0));
 return a
}
function selectBox(k,selected){
 return '<label class="sort" data-has="'+!!selected+'"><span>'+esc(selected||fields[k])+'</span>'+ico('chevron')+'<select data-field="'+k+'" aria-label="'+esc(fields[k])+'"><option value="">'+esc(fields[k])+'</option>'+options[k].map(v=>'<option'+(selected===v?' selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>'
}
function drawMenu(){
 const icons={'':'grid','Đèn pha NLMT':'flood','Liền thể NLMT':'integrated','Bàn chải NLMT':'street','UFO NLMT':'ufo','Trụ cổng':'gate'};
 const names=cats.map(c=>'<button data-cat="'+esc(c)+'" aria-pressed="'+(filter===c)+'">'+ico(icons[c]||'sun')+'<span>'+esc(c?shortType({category:c}):'Tất cả')+'</span><small>'+(c?items.filter(p=>p.category===c).length:items.length)+'</small></button>').join('');
 const nav=$('#types');
 if(nav.innerHTML!==names){nav.innerHTML=names;const target=nav.querySelector('[aria-pressed=true]');if(target)nav.scrollLeft=target.offsetLeft-(nav.clientWidth-target.offsetWidth)/2}
 $('#selects').innerHTML=Object.keys(fields).map(k=>selectBox(k,criteria[k])).join('');
 const active=Object.keys(fields).filter(k=>criteria[k]),n=active.length;
 $('#applied').textContent=n;$('#applied').hidden=!n;
 const tags=favorite?[['favorite','Yêu thích']]:[];
 for(const k of active)tags.push([k,criteria[k]]);
 if(query)tags.push(['query',$('#search').value]);
 $('#active').hidden=!tags.length;
 $('#active').innerHTML=tags.map(([k,name])=>'<button data-remove-filter="'+k+'">'+esc(name)+ico('close')+'</button>').join('')+(tags.length?'<button data-do="reset">Xóa bộ lọc</button>':'');
 $('#orderLabel').textContent=$('#order').value;
 $('#total').textContent=fmt(visible.length)+' mẫu'
}
function filterMenu(draft={...criteria}){
 const optionsHTML=Object.entries(fields).map(([k,title])=>'<div class="facet"><h3>'+title+'</h3><div>'+options[k].map((v,i)=>'<button data-facet="'+k+'" data-index="'+i+'" aria-pressed="'+(draft[k]===v)+'">'+esc(v)+'</button>').join('')+'</div></div>').join('');
 showDialog('drawer filters','Bộ lọc',closeBtn+'<div class="drawerTitle"><h2>Bộ lọc</h2></div><div class="rows">'+optionsHTML+'</div><div class="bottom"><button class="outline" id="clean">Đặt lại</button><button class="dark" id="apply">Xem kết quả</button></div>');
 const result=()=>{$('#apply').textContent='Xem '+items.filter(p=>rowMatches(p,draft)).length+' mẫu'};
 result();
 pop.querySelector('.rows').onclick=e=>{
  const b=e.target.closest('[data-facet]');if(!b)return;
  const k=b.dataset.facet,v=options[k][+b.dataset.index];draft[k]=draft[k]===v?'':v;
  b.parentElement.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b&&!!draft[k])));result()
 };
 $('#clean').onclick=()=>filterMenu({});
 $('#apply').onclick=()=>{criteria=draft;closePopup();refresh(true)}
}
// Mẫu thay thế cho các liên kết cũ và danh sách khách đã lưu.
const replacements=new Map(Object.entries({"46b32aa3d7fb":"6dc0ea3050cb","63a8e658e6c1":"080d642c6845","56672d160832":"c52995a99111"}));
function currentId(id){
 if(byId.has(id))return id;
 return replacements.get(id)||id
}
function restoreSelections(){
 chosen={};
 for(const [old,n] of Object.entries(get('chosen')||{})){
  const id=currentId(old);
  if(byId.has(id)&&Number.isInteger(n)&&n>0&&n<=999)chosen[id]=Math.min(999,(chosen[id]||0)+n)
 }
 liked=new Set((get('liked')||[]).map(currentId).filter(id=>byId.has(id)))
}
async function start(){
 items=(await json('san-pham.json?v=nlmt4')).items;prepare(items);
 restoreSelections();
 loaded=true;refresh();syncHash()
}
function card(p){
 return '<article data-id="'+p.id+'"><button class="show" data-do="open" aria-label="'+esc(p.name+' · '+cash(p))+'"><span class="frame">'+picture(p.photos[0],p.name)+'</span><span class="caption"><strong class="model">'+esc(p.label)+'</strong><small>'+esc(p.brief)+'</small>'+retailPrice(p)+'</span></button>'+heart(p)+'<button class="add" data-do="add" aria-label="'+(chosen[p.id]?'Bỏ chọn':'Chọn mẫu')+'" aria-pressed="'+!!chosen[p.id]+'">'+ico(chosen[p.id]?'check':'plus')+'</button></article>'
}
function heart(p){return '<button class="heart" data-do="heart" aria-pressed="'+liked.has(p.id)+'" aria-label="'+(liked.has(p.id)?'Bỏ yêu thích':'Yêu thích')+'">'+ico('heart')+'</button>'}
function addMore(){
 if(offset>=visible.length)return;
 const batch=visible.slice(offset,offset+48);offset+=batch.length;
 area.insertAdjacentHTML('beforeend',batch.map(card).join(''));hydrate(area);
 if(offset<visible.length)more.observe($('#next'));else more.unobserve($('#next'))
}
const more=new IntersectionObserver(list=>{if(list[0].isIntersecting)addMore()},{rootMargin:'750px 0px'});
function refresh(top=false){
 if(!loaded)return;
 buttons();visible=selectRows();drawMenu();
 $('#banner').hidden=!!(query||favorite||filter||Object.values(criteria).some(Boolean));
 area.className=view;
 for(const x of ['grid','list'])$('#'+x).setAttribute('aria-pressed',String(view===x));
 more.unobserve($('#next'));dropImages(area);area.textContent='';offset=0;
 statusBox.hidden=!!visible.length;
 if(!visible.length)statusBox.innerHTML='<h3>'+(favorite&&!liked.size?'Chưa có mẫu yêu thích':'Chưa có đèn phù hợp')+'</h3><p>'+(favorite&&!liked.size?'Nhấn trái tim để lưu mẫu đèn.':'Hãy thử một mã đèn hoặc bộ lọc khác.')+'</p><button class="dark" data-do="reset">Xem tất cả</button>';
 addMore();
 if(top)browse(false)
}
function setFilter(c){filter=c;favorite=false;criteria={};query='';$('#search').value='';refresh(true)}
function clear(){setFilter('')}
function browse(smooth=true){$('#store').scrollIntoView({block:'start',behavior:smooth?'smooth':'instant'})}
function compare(){
 const list=Object.keys(chosen).map(k=>byId.get(k));
 const rows=[['Giá bán',cash],['Dòng đèn',shortType],['Công suất theo mã',p=>p.power],['Dung lượng pin',p=>p.battery],['Thời gian sáng',p=>p.dur],['Thời gian sạc',p=>p.charge],['Kích thước đèn',p=>p.size],['Kích thước tấm pin',p=>p.panel],['Chất liệu',p=>p.material],['Chống nước',p=>p.rating]].filter(([,f])=>list.some(f));
 const head=list.map(p=>'<th data-id="'+p.id+'"><button data-do="open">'+picture(p.photos[0],p.name)+esc(p.name)+'</button></th>').join('');
 const body=rows.map(([name,f])=>'<tr><th scope="row">'+name+'</th>'+list.map(p=>'<td>'+esc(f(p)||'—')+'</td>').join('')+'</tr>').join('');
 showDialog('comparison','So sánh đèn',closeBtn+'<div class="drawerTitle"><h2>So sánh đèn</h2><button data-do="backBag">'+ico('left')+'Đã chọn</button></div><div class="tableBox"><table><thead><tr><th>Mẫu đèn</th>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div>')
}
function showDialog(cls,label,html){
 if(pop.contains(message)){message.hidden=true;document.body.appendChild(message)}
 dropImages(pop);pop.className=cls;pop.setAttribute('aria-label',label);pop.innerHTML=html;
 if(!pop.open)pop.showModal();pop.scrollTop=0;hydrate(pop)
}
function closePopup(){
 if(pop.open)pop.close();
 if(location.hash.startsWith('#mau/'))history.replaceState(null,'',location.pathname+location.search);
 current=null
}
function syncHash(){
 const oldId=location.hash.replace(/^#mau\//,'');
 const p=byId.get(currentId(oldId));
 if(p&&oldId!==p.id)history.replaceState(null,'','#mau/'+p.id);
 if(p)detail(p,false);
 else if(pop.open&&current)closePopup()
}
function describe(p){
 const paragraphs=(p.description||'').trim().split(/\n\s*\n/).filter(Boolean);
 if(!paragraphs.length)return '';
 return '<section class="intro"><h3>Điểm nổi bật</h3>'+paragraphs.map(s=>'<p>'+esc(s)+'</p>').join('')+'</section>'
}
function detail(p,route=true){
 current=p;photo=0;
 if(route){const hash='#mau/'+p.id;if(location.hash.startsWith('#mau/'))history.replaceState(null,'',hash);else history.pushState(null,'',hash)}
 const g=byRow.get(p.id);
 const variants=g.length>1?'<div class="versions"><h3>Các phiên bản</h3>'+g.map((x,i)=>'<button class="outline" data-variant="'+x.id+'" aria-pressed="'+(x===p)+'">'+esc(x.name+' · '+cash(x))+'</button>').join('')+'</div>':'';
 const gallery='<div class="gallery"><div id="large">'+picture(p.photos[0],p.name,'full')+'</div>'+(p.photos.length>1?'<div class="minis">'+p.photos.map((r,i)=>'<button aria-label="Ảnh '+(i+1)+'" data-pic="'+i+'" aria-pressed="'+(!i)+'">'+picture(r)+'</button>').join('')+'</div>':'')+'</div>';
 showDialog('detail',p.name,closeBtn+'<div class="detailbody">'+gallery+'<section class="info"><span class="tag">'+esc(p.category)+'</span><h2>'+esc(p.name)+'</h2>'+(p.code&&!p.name.includes(p.code)?'<p>Mã sản phẩm <b>'+esc(p.code)+'</b></p>':'')+retailPrice(p)+'<div class="productTools" data-id="'+p.id+'"><button class="dark" data-do="add">'+ico(chosen[p.id]?'check':'bag')+(chosen[p.id]?'Đã chọn · Bỏ chọn':'Chọn mẫu')+'</button>'+heart(p)+'<button class="outline" aria-label="Sao chép liên kết" data-do="link">'+ico('share')+'</button></div>'+callLink+variants+describe(p)+(p.spec?'<h3>Thông số sản phẩm</h3><p class="spec">'+esc(p.spec)+'</p>':'')+(p.reference?'<p>Ảnh tham khảo. Vui lòng xác nhận lại mã khi chọn mẫu.</p>':'')+
 '</section></div><div class="step"><button data-step="-1">'+ico('left')+'Mẫu trước</button><button data-step="1">Mẫu tiếp'+ico('right')+'</button>'+chatLink+'</div>');
}
function showPhoto(i){photo=i;const large=$('#large');dropImages(large);large.innerHTML=picture(current.photos[i],current.name,'full');hydrate(large);pop.querySelectorAll('[data-pic]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.pic===i)))}
function step(n){if(!current)return;const list=visible.includes(current)?visible:items;const i=list.indexOf(current);if(list.length)detail(list[(i+n+list.length)%list.length])}
function changeCard(id,kind){
 const p=byId.get(id);
 if(kind==='add'){
  if(chosen[id])delete chosen[id];else chosen[id]=1;
  put('chosen',chosen);notify(chosen[id]?'Đã thêm vào danh sách':'Đã bỏ chọn mẫu')
 }else{
  if(liked.has(id))liked.delete(id);else liked.add(id);put('liked',[...liked])
 }
 buttons();
 if(favorite&&kind==='heart')refresh();
 else{const target=area.querySelector('[data-id="'+id+'"]');if(target){dropImages(target);target.outerHTML=card(p);hydrate(area)}}
 if(current&&current.id===id){
  const a=pop.querySelector('[data-do=add]');a.innerHTML=ico(chosen[id]?'check':'bag')+(chosen[id]?'Đã chọn · Bỏ chọn':'Chọn mẫu');
  pop.querySelector('.heart').outerHTML=heart(p)
 }
}
function notify(msg){(pop.open?pop:document.body).appendChild(message);toast(msg)}
function bag(){
 const list=Object.keys(chosen).map(k=>byId.get(k));
 const qty=list.reduce((v,p)=>v+chosen[p.id],0);
 const rows=list.map(p=>'<div class="row" data-id="'+p.id+'"><button class="tile" data-do="open">'+picture(p.photos[0],p.name)+'</button><section><strong>'+esc(p.name)+'</strong>'+retailPrice(p)+'<div class="quantity"><button data-qty="-1" aria-label="Giảm số lượng" '+(chosen[p.id]<=1?'disabled':'')+'>'+ico('minus')+'</button><span>'+chosen[p.id]+'</span><button data-qty="1" aria-label="Tăng số lượng">'+ico('plus')+'</button></div></section><button aria-label="Bỏ mẫu" data-qty="0">'+ico('trash')+'</button></div>').join('');
 showDialog('drawer','Danh sách đã chọn',closeBtn+'<div class="drawerTitle"><h2>Mẫu đã chọn</h2><p>'+list.length+' mẫu · '+qty+' đèn</p></div>'+(list.length?'<div class="rows">'+rows+'</div><div class="bottom">'+(list.length>=2?'<button class="outline" data-do="compare">'+ico('compare')+'So sánh '+list.length+' mẫu</button>':'<small>Chọn thêm một mẫu để so sánh thông số.</small>')+(list.every(p=>p.price>0)?'<p>Tạm tính <b>'+fmt(list.reduce((sum,p)=>sum+chosen[p.id]*p.price,0))+' ₫</b></p>':'')+'<label><input type="checkbox" id="links" checked> Kèm liên kết từng mẫu</label><button class="dark" data-do="copy">'+ico('copy')+'Sao chép danh sách</button><small>Dán danh sách vào tin nhắn gửi TỔNG KHO ĐÈN NLMT ZLSOLAR.</small><div class=contacts>'+callLink+chatLink+'</div></div>':'<div class="empty">'+ico('bag')+'<p>Nhấn dấu + trên sản phẩm để thêm vào danh sách.</p><button data-do="close" class="dark">Tiếp tục xem</button></div>'));
}
function textList(links){
 return 'Tôi muốn tư vấn các mẫu đèn sau của TỔNG KHO ĐÈN NLMT ZLSOLAR\n\n'+Object.entries(chosen).map(([id,n],i)=>{
  const p=byId.get(id);return (i+1)+'. '+p.name+(p.code&&!p.name.includes(p.code)?' ['+p.code+']':'')+' · '+cash(p)+' × '+n+(links?'\n'+sourceLink(p):'')
 }).join('\n\n')
}
async function copy(value){
 try{await navigator.clipboard.writeText(value);notify('Đã sao chép')}
 catch{if(!$('#manual')){const t=document.createElement('textarea');t.id='manual';t.rows=5;pop.append(t)}$('#manual').value=value;$('#manual').select();notify('Chọn Sao chép trong ô văn bản')}
}
const message=$('#toast');
pop.addEventListener('close',()=>{document.body.appendChild(message);message.hidden=true});

pop.oncancel=e=>{e.preventDefault();closePopup()};
pop.onclick=e=>{if(e.target===pop){const r=pop.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closePopup()}};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset,id=b.closest('[data-id]')?.dataset.id;
 if(d.removeFilter!=null){
  const key=d.removeFilter;
  if(key==='query'){query='';$('#search').value=''}else if(key==='favorite')favorite=false;else delete criteria[key];
  return refresh(true)
 }
 if(d.cat!=null)return setFilter(d.cat);
 if(d.variant)return detail(byId.get(d.variant));
 if(d.pic!=null)return showPhoto(+d.pic);
 if(d.step)return step(+d.step);
 if(d.qty!=null){
  const y=pop.querySelector('.rows').scrollTop;
  if(+d.qty===0)delete chosen[id];else chosen[id]=Math.max(1,Math.min(999,chosen[id]+Number(d.qty)));
  put('chosen',chosen);buttons();bag();if(pop.querySelector('.rows'))pop.querySelector('.rows').scrollTop=y;
  const btn=area.querySelector('[data-id="'+id+'"] .add');if(btn&&!chosen[id]){btn.innerHTML=ico('plus');btn.setAttribute('aria-pressed','false');btn.setAttribute('aria-label','Chọn mẫu')}return
 }
 switch(d.do){
 case 'open':return detail(byId.get(id));
 case 'close':return closePopup();
 case 'reset':return clear();
 case 'link':return copy(sourceLink(current));
 case 'heart':case 'add':return changeCard(id,d.do);
 case 'compare':return compare();
 case 'backBag':return bag();
 case 'copy':return copy(textList($('#links').checked))
 }
});
let x=0,y=0;
pop.addEventListener('touchstart',e=>{x=e.touches[0].clientX;y=e.touches[0].clientY},{passive:true});
pop.addEventListener('touchend',e=>{if(!current||!e.target.closest('#large'))return;const d=x-e.changedTouches[0].clientX;if(Math.abs(d)>55&&Math.abs(d)>Math.abs(y-e.changedTouches[0].clientY)*1.5)step(Math.sign(d))},{passive:true});
document.addEventListener('keydown',e=>{if(pop.open&&current&&['ArrowLeft','ArrowRight'].includes(e.key))step(e.key==='ArrowLeft'?-1:1)});
window.addEventListener('popstate',syncHash);

$('#like').onclick=()=>{favorite=!favorite;query='';filter='';criteria={};$('#search').value='';refresh(true)};
$('#filters').onclick=()=>{if(loaded)filterMenu()};
$('#selects').onchange=e=>{const k=e.target.dataset.field;if(k){criteria[k]=e.target.value;refresh(true)}};
$('#bag').onclick=bag;$('#explore').onclick=()=>browse();$('#toTop').onclick=()=>scrollTo({top:0,behavior:'smooth'});
$('#order').onchange=()=>refresh(true);
for(const id of ['list','grid'])$('#'+id).onclick=()=>{view=id;put('view',view);area.className=view;for(const k of ['grid','list'])$('#'+k).setAttribute('aria-pressed',String(view===k));browse(false)};
$('#search').oninput=e=>{query=fold(e.target.value).replaceAll('×','x');refresh(true)};
start().catch(e=>{statusBox.hidden=false;statusBox.innerHTML='<p>Chưa tải được đèn. Vui lòng kiểm tra kết nối.</p><a href="./">Tải lại</a>'});
