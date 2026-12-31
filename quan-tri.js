'use strict';
(()=>{
const repo='dubai-2020/zlsolar',root='https://api.github.com/repos/'+repo,editor=$('#editor'),pageSize=32;
let token='',sha='',catalog=null,page=0,view=[],busy=false,urls=[];
const b64=bytes=>{let out='';for(let i=0;i<bytes.length;i+=8192)out+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(out)};
async function api(path='',body=null){
 const res=await fetch(root+path,{method:body?'PUT':'GET',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,referrerPolicy:'no-referrer',credentials:'omit',redirect:'error',cache:'no-store'});
 if(res.status===401)throw Error('Mã đăng nhập không hợp lệ hoặc đã hết hạn.');
 if(res.status===403||res.status===404)throw Error('Không truy cập được cửa hàng. Kiểm tra tài khoản và quyền Contents của mã.');
 if(res.status===409||res.status===422)throw Error('Chưa lưu. Dữ liệu có thể vừa thay đổi. Tải lại trang và mở bản mới trước khi sửa.');
 if(!res.ok)throw Error('GitHub chưa xác nhận thay đổi. Vui lòng kiểm tra lại trên GitHub trước khi thử lại.');
 return res.json()
}
async function load(){
 const file=await api('/contents/san-pham.json?ref=main');
 const body=file.encoding==='base64'?file:await api('/git/blobs/'+file.sha);
 const data=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(body.content),ch=>ch.charCodeAt(0))));
 if(data.format!==1||!Array.isArray(data.items))throw Error('Tệp sản phẩm không đúng định dạng.');
 sha=file.sha;catalog=data
}
$('#login').onsubmit=async e=>{
 e.preventDefault();if(busy)return;
 const b=e.currentTarget.querySelector('button');busy=true;b.disabled=true;$('#error').textContent='';
 try{
  token=$('#token').value.trim();$('#token').value='';
  if(!/^github_pat_[0-9A-Za-z_]+$/.test(token))throw Error('Chỉ dùng fine-grained token cho riêng cửa hàng.');
  const info=await api();
  if(info.full_name.toLowerCase()!==repo||!info.permissions?.push)throw Error('Tài khoản chưa có quyền ghi vào kho bán hàng.');
  await load();renderCategories();filter();
  $('#gate').hidden=true;$('#exit').hidden=false;$('#manager').hidden=false
 }catch(err){token='';$('#error').textContent=err instanceof TypeError?'Chưa kết nối được với GitHub. Hãy kiểm tra kết nối.':err.message}
 finally{busy=false;b.disabled=false}
};
function logout(){token='';catalog=null;$('#gate').hidden=false;$('#manager').hidden=true;$('#exit').hidden=true;$('#token').value='';editor.close()}
$('#exit').onclick=()=>{logout();location.reload()};
window.addEventListener('pagehide',logout);
const categories=()=>[...new Set(catalog.items.map(p=>p.category))].sort((a,b)=>a.localeCompare(b,'vi'));
function renderCategories(){
 const cat=$('#category'),prev=cat.value;
 cat.innerHTML='<option value="">Tất cả danh mục</option>'+categories().map(c=>'<option>'+esc(c)+'</option>').join('');if(categories().includes(prev))cat.value=prev
}
function filter(reset=true){
 const q=fold($('#query').value),c=$('#category').value,r=$('#rates').selectedIndex;
 view=catalog.items.filter(p=>(!c||c===p.category)&&(!r||(r===1?!!p.price:!p.price))&&findMatch(p,q));
 page=reset?0:Math.max(0,Math.min(page,Math.ceil(view.length/pageSize)-1));paint()
}
function paint(){
 const n=Math.ceil(view.length/pageSize);
 $('#total').textContent=displayNum(view.length)+' / '+displayNum(catalog.items.length)+' phiên bản';
 const box=$('#results');dropImages(box);
 box.innerHTML=view.slice(page*pageSize,(page+1)*pageSize).map((p,i)=>'<div class="row"><div class="editpic">'+picture(p.photos[0])+'</div><section><small>'+esc(p.category)+'</small><strong>'+esc(p.name)+'</strong>'+(valueLabel(p.price)||'<small>Chưa đặt giá</small>')+'</section><button class="outline" data-i="'+i+'">'+ico('edit')+'Sửa</button></div>').join('')||'<p>Không có sản phẩm phù hợp.</p>';
 hydrate(box);$('#page').textContent=(n?page+1:0)+' / '+n;$('#prev').disabled=page===0;$('#nextPage').disabled=page+1>=n
}
for(const k of ['#query','#rates','#category'])$(k).oninput=()=>filter();
$('#prev').onclick=()=>{page--;paint();scrollTo(0,0)};
$('#nextPage').onclick=()=>{page++;paint();scrollTo(0,0)};
$('#create').onclick=()=>edit();
$('#results').onclick=e=>{const b=e.target.closest('[data-i]');if(b)edit(view[page*pageSize+Number(b.dataset.i)])};
function readPrice(value){
 const s=value.trim().replace(/[₫đ]/gi,'').trim();if(!s)return null;
 if(!/^(\d+|\d{1,3}([., ]\d{3})+)$/.test(s))throw Error('Nhập giá theo đồng, ví dụ 1.250.000. Để trống để gỡ giá.');
 const n=Number(s.replace(/\D/g,''));if(n<1||!Number.isSafeInteger(n)||n>1e12)throw Error('Giá không hợp lệ.');return n
}
async function optimize(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15000000)throw Error('Chọn ảnh JPG, PNG hoặc WebP tối đa 15 MB.');
 const img=await createImageBitmap(file);const ratio=Math.min(1,1000/Math.max(img.width,img.height));
 const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));
 canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close();
 const blob=await new Promise(r=>canvas.toBlob(r,'image/webp',.81));
 if(blob?.type!=='image/webp')throw Error('Trình duyệt chưa hỗ trợ lưu ảnh WebP.');return blob
}
function clearEditor(){dropImages(editor);for(const u of urls)URL.revokeObjectURL(u);urls=[];editor.innerHTML=''}
editor.onclose=clearEditor;
editor.oncancel=e=>{if(busy)e.preventDefault()};
function edit(item){
 const curr=item||{id:crypto.randomUUID().replaceAll('-','').slice(0,12),name:'',category:$('#category').value,photos:[]};
 const images=curr.photos.map(ref=>({ref}));
 editor.innerHTML='<h2>'+(item?'Sửa sản phẩm':'Thêm sản phẩm')+'</h2><form id="change"><fieldset><label>Tên sản phẩm<input required maxlength="240" id="name" value="'+esc(curr.name)+'"></label><div class="duo"><label>Mã sản phẩm<input id="code" maxlength="90" value="'+esc(curr.code)+'"></label><label>Danh mục<input required list="options" id="cat" maxlength="100" value="'+esc(curr.category)+'"></label></div><datalist id="options">'+categories().map(c=>'<option value="'+esc(c)+'"></option>').join('')+'</datalist><label>Mô tả sản phẩm<textarea id="description" rows="5" maxlength="2000" placeholder="Điểm nổi bật, cách sử dụng, cam kết bán hàng">'+esc(curr.description)+'</textarea></label><label>Thông số sản phẩm<textarea id="spec" rows="4" maxlength="6000">'+esc(curr.spec)+'</textarea></label><label>Giá công khai (đồng)<input inputmode="numeric" placeholder="Để trống để hiện “Hỏi giá”" id="price" value="'+(curr.price?displayNum(curr.price):'')+'"></label><small>Chỉ điền giá muốn báo cho khách. Để trống để hiện “Hỏi giá”. Các bản đã đăng vẫn còn trong lịch sử GitHub.</small><div><label>Thêm ảnh sản phẩm<input id="file" type="file" multiple accept="image/webp,image/jpeg,image/png"></label><small>Ảnh đầu tiên là ảnh đại diện. Nhấn vào ảnh để gỡ. Chỉ dùng ảnh đã xóa số điện thoại.</small><div id="photos" class="minis"></div></div>'+(curr.reference?'<label><span><input type="checkbox" id="ref" checked> Ghi chú ảnh tham khảo</span></label>':'')+'<p id="warning" role="alert" class="error"></p><div class="edactions">'+(item?'<button class="danger" type="button" id="remove">'+ico('trash')+'Gỡ mẫu</button>':'')+'<button class="outline" type="button" id="cancel">Hủy</button><button class="dark" id="save">Lưu lên GitHub</button></div><div class="confirm" hidden><p>Gỡ phiên bản này khỏi cửa hàng?</p><button type="button" class="outline" id="back">Quay lại</button><button type="button" class="danger" id="ok">Xác nhận gỡ</button></div></fieldset></form>';
 const warn=$('#warning'),field=editor.querySelector('fieldset'),files=$('#file');
 function draw(){
  const box=$('#photos');dropImages(box);
  box.innerHTML=images.map((x,i)=>'<button type="button" aria-label="Gỡ ảnh '+(i+1)+'" data-remove="'+i+'">'+(x.url?'<img src="'+esc(x.url)+'" alt="Ảnh mới">':picture(x.ref))+ico('close')+'</button>').join('');hydrate(box)
 }
 $('#photos').onclick=e=>{const b=e.target.closest('button');if(b){images.splice(+b.dataset.remove,1);draw()}};
 files.onchange=()=>{for(const file of files.files){const url=URL.createObjectURL(file);urls.push(url);images.push({file,url})}files.value='';draw()};
 $('#cancel').onclick=()=>editor.close();
 async function save(remove){
  if(busy)return;busy=true;field.disabled=true;warn.textContent='';$('#save').textContent='Đang lưu…';
  try{
   let next=catalog.items.filter(p=>p.id!==curr.id);
   if(!remove){
    const obj={id:curr.id,name:$('#name').value.trim(),category:$('#cat').value.trim(),photos:[],updated:Date.now()};
    if(!obj.name||!obj.category)throw Error('Hãy nhập tên sản phẩm và danh mục.');
    obj.category=categories().find(s=>fold(s)===fold(obj.category))||obj.category;
    if($('#code').value.trim())obj.code=$('#code').value.trim();
    if($('#description').value.trim())obj.description=$('#description').value.trim();
    if($('#spec').value.trim())obj.spec=$('#spec').value.trim();
    if($('#ref')?.checked)obj.reference=true;
    const price=readPrice($('#price').value);if(price)obj.price=price;
    const existing=next.find(other=>signature(other)===signature(obj)&&fold(other.name)===fold(obj.name)&&fold(other.spec)===fold(obj.spec));
    if(existing&&(!item||signature(curr)!==signature(obj)))throw Error('Mẫu này đã có. Hãy thêm đặc điểm riêng vào tên phiên bản.');
    for(const im of images)if(im.file&&!im.blob)im.blob=await optimize(im.file);
    const latest=await api('/contents/san-pham.json?ref=main');
    if(latest.sha!==sha)throw Error('Có bản cập nhật khác. Tải lại trang trước khi chỉnh sửa.');
    for(const im of images){
     if(im.file&&!im.ref){
      const name='sp-'+crypto.randomUUID()+'.webp';
      await api('/contents/'+name,{message:'Thêm ảnh cửa hàng',branch:'main',content:b64(new Uint8Array(await im.blob.arrayBuffer()))});im.ref=name
     }
     obj.photos.push(im.ref)
    }
    if(item)next=catalog.items.map(x=>x.id===obj.id?obj:x);else next.unshift(obj)
   }
   const data={...catalog,items:next};
   const result=await api('/contents/san-pham.json',{message:remove?'Gỡ mẫu khỏi cửa hàng':'Cập nhật sản phẩm cửa hàng',sha,branch:'main',content:b64(new TextEncoder().encode(JSON.stringify(data)))});
   sha=result.content.sha;catalog=data;editor.close();renderCategories();filter(false);toast('Đã lưu. GitHub Pages đang cập nhật cửa hàng.')
  }catch(err){warn.textContent=err instanceof TypeError?'Chưa xác nhận được thay đổi. Hãy kiểm tra lại kết nối và GitHub.':err.message}
  finally{busy=false;field.disabled=false;if($('#save'))$('#save').textContent='Lưu lên GitHub'}
 }
 $('#change').onsubmit=e=>{e.preventDefault();if(!$('.edactions').hidden)save(false)};
 if(item){
  const prompt=v=>{$('.confirm').hidden=!v;$('.edactions').hidden=v};
  $('#remove').onclick=()=>prompt(true);$('#back').onclick=()=>prompt(false);$('#ok').onclick=()=>save(true)
 }
 editor.showModal();editor.scrollTop=0;draw()
}
})();
