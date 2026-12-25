'use strict';
const $=id=>document.getElementById(id), esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const official='https://csoconnect.ust.hk/edm/api/public/opening-hours';
const hongkong=()=>new Date(Date.now()+8*3600000).toISOString();
const today=()=>hongkong().slice(0,10);
function read(key,fallback){try{return JSON.parse(localStorage.getItem('bites1:'+key))||fallback}catch{return fallback}}
function put(key,value){try{localStorage.setItem('bites1:'+key,JSON.stringify(value));return true}catch{return false}}
const safe=x=>{try{let u=new URL(x);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}}
const pad=n=>String(n).padStart(2,'0');
function keyDate(v){let m=v.match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})/);if(!m)return '';let month='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').indexOf(m[2])+1;return month?m[3]+'-'+pad(month)+'-'+pad(m[1]):''}
const short=d=>Number(d.slice(5,7))+'/'+Number(d.slice(8,10));
const dayname=d=>d===today()?'今天':short(d)+' 周'+'日一二三四五六'[new Date(d+'T00:00:00Z').getUTCDay()];
function schedule(data){
 const [head,...rows]=data.rows,map={};
 head.forEach((h,i)=>{let d=keyDate(h);if(!d)return;map[d]=Object.fromEntries(rows.map(r=>[r[0].trim(),r[i]||'']))});
 if(!Object.keys(map).length||rows.length<10||!stores.some(r=>rows.some(l=>l[0]===r.key)))throw Error('format');
 return map
}
let db=read('personal',{fav:[],custom:{}}),cache=read('hours',initial);
if(cache.at<initial.at)cache=initial;
let map=schedule(cache),filter='all',chosen=today(),prevDay=today(),net='cache',busy=false;
function items(){
 const all=stores.map(x=>({...x,...db.custom[x.id]}));
 for(let [id,x] of Object.entries(db.custom))if(id.startsWith('own-'))all.push({id,key:'',icon:'🍴',...x});
 return all
}
function persist(newdb){
 if(!put('personal',newdb)){alert('本机储存空间不足或当前模式不支持保存，暂未更改。');return false}
 db=newdb;render();return true
}
function state(x){
 const raw=map[chosen]?.[x.key]||'';
 const res=(label,hours='',cls='',note='',rank=3)=>({label,hours,cls,note,rank});
 if(!x.key)return res('自存','暂无校方时间');
 if(!raw)return res('暂未公布');
 if(/^closed/i.test(raw)){
  const next=Object.keys(map).sort().find(d=>d>chosen&&/^\d{1,2}:\d{2}/.test(map[d][x.key]));
  return res('休息',next?short(next)+' '+map[next][x.key].split(' ')[0]+' 再开':'', '', '',4)
 }
 if(/^24.hour/i.test(raw))return res('全天营业','','live','',0);
 const match=raw.match(/(\d{1,2}:\d\d)\s*[-–]\s*(\d{1,2}:\d\d)/),last=raw.match(/Last Order:\s*(\d{1,2}:\d\d)/i)?.[1];
 if(!match||[...raw.matchAll(/\d{1,2}:\d\d\s*[-–]/g)].length>1)return res('查时段',raw);
 const [,a,b]=match,hrs=a+'–'+b,note=last?'最后点单 '+last:'';
 if(chosen!==today())return res('营业',hrs,'live',note,0);
 const minutes=s=>Number(s.split(':')[0])*60+Number(s.split(':')[1]),now=minutes(hongkong().slice(11,16));
 if(now<minutes(a))return res('未开门',hrs,'',note,1);
 if(now>=minutes(b))return res('已打烊',hrs,'',note,3);
 if(last&&now>=minutes(last))return res('已截单',hrs,'soon',note,2);
 return minutes(last||b)-now<=30?res(last?'即将截单':'即将打烊',hrs,'soon',note,0):res('营业中',hrs,'live',note,0)
}
const aTag=(url,label,cls='btn')=>safe(url)?'<a class="'+cls+'" href="'+esc(safe(url))+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>':'';
const button=(act,id,label,cls='btn alt')=>'<button class="'+cls+'" data-act="'+act+'" data-id="'+esc(id)+'">'+esc(label)+'</button>';
function badge(s){return '<span class="status '+s.cls+'">'+esc(s.label)+'</span>'+esc(s.hours)+(s.note?'<span class="subline">'+esc(s.note)+'</span>':'')}
function render(){
 const dates=[today(),...Object.keys(map).filter(d=>d>today()).sort()];
 if(!dates.includes(chosen))chosen=today();
 $('day').innerHTML=dates.map(d=>'<option value="'+d+'">'+dayname(d)+'</option>').join('');$('day').value=chosen;
 const updated=new Date(cache.at+8*3600000).toISOString();
 $('sync').textContent=(net==='live'?'校方表 · ':net==='loading'?'更新中 · 缓存 ':net==='failed'?'更新失败 · 缓存 ':'本机缓存 ')+short(updated)+' '+updated.slice(11,16);
 const list=items().map(x=>({...x,s:state(x),fav:db.fav.includes(x.id)})),q=$('query').value.toLowerCase().trim();
 const open=list.filter(x=>!x.id.startsWith('own-')&&x.s.rank===0).length;
 $('count').textContent=map[chosen]?open+(chosen===today()?' 家营业中':' 家营业'):'校方暂未公布';
 document.querySelectorAll('[data-f]').forEach(el=>{el.classList.toggle('on',filter===el.dataset.f);if(el.dataset.f==='open')el.textContent=chosen===today()?'营业中':'营业';if(el.dataset.f==='order')el.textContent='有入口'});
 const shown=list.filter(x=>(!q||[x.title,x.key,x.loc].join(' ').toLowerCase().includes(q))&&(filter==='all'||filter==='fav'&&x.fav||filter==='open'&&x.s.rank===0||filter==='order'&&(x.url||x.photo))).sort((a,b)=>b.fav-a.fav||a.s.rank-b.s.rank);
 $('list').innerHTML=shown.map(x=>{
 const main=x.s.rank!==0&&x.key?button('detail',x.id,'查看详情'):x.url?aTag(x.url,x.label||'去点餐'):button('detail',x.id,x.photo?(x.label||'出示码'):'详情 / 收码',x.photo?'btn':'btn alt');
 return '<article><div class="row"><button class="food" data-act="detail" data-id="'+x.id+'"><span class="face">'+x.icon+'</span><div><h3>'+esc(x.title)+'</h3><small>'+esc(x.loc)+' ›</small></div></button><button aria-label="'+(x.fav?'取消收藏':'收藏')+esc(x.title)+'" class="star '+(x.fav?'lit':'')+'" data-act="fav" data-id="'+x.id+'">'+(x.fav?'★':'☆')+'</button></div><div class="row actions"><div>'+badge(x.s)+'</div>'+main+'</div></article>'
 }).join('')||'<div class="empty">'+(filter==='fav'?'点餐厅右侧的星标，就能在这里找到它。':'没有匹配的餐厅，试试其他日期或筛选。')+'</div>'
}
async function sync(){
 if(busy)return;busy=true;net='loading';$('refresh').disabled=true;render();
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),10000);
 try{
  const r=await fetch(official,{credentials:'omit',cache:'no-store',signal:ctl.signal});if(!r.ok)throw Error('status');
  const doc=new DOMParser().parseFromString(await r.text(),'text/html');
  const rows=[...doc.querySelector('table').rows].map(r=>[...r.cells].map(v=>v.textContent.trim().replace(/\s+/g,' ')));
  const fresh={rows,at:Date.now()},m=schedule(fresh);
  if(!m[today()]&&map[today()])throw Error('stale');
  cache=fresh;map=m;put('hours',cache);net='live'
 }catch{net='failed'}finally{clearTimeout(timer);busy=false;$('refresh').disabled=false;render()}
}
function modal(content){$('content').innerHTML=content;if(!$('sheet').open)$('sheet').showModal();$('sheet').scrollTop=0}
function details(x){
 const saved=!!db.custom[x.id];let qr='';
 if(x.photo)qr='<img class="pic" alt="已存图片" src="'+esc(x.photo)+'"><p class="hint">长按保存图片，微信小程序码可在微信扫一扫中选择相册识别。</p>';
 else if(x.url){try{let code=qrcode(0,'M');code.addData(safe(x.url));code.make();qr='<img class="qr" alt="入口二维码" src="'+code.createDataURL(6,24)+'">'}catch{}}
 const tip=['17','21'].includes(x.id)?'Keeta 中请选择 HKUST 分店。':x.id==='3'?'请用微信识别小程序码。':'下单前请核对门店、桌号和取餐方式。';
 modal('<h2>'+x.icon+' '+esc(x.title)+'</h2><p>'+esc(x.loc)+' · '+dayname(chosen)+'</p><p>'+badge(state(x))+'</p>'+qr+'<p class="hint">'+(x.url?esc(new URL(x.url).hostname)+' · ':'')+tip+'</p><div class="tiles">'+aTag(x.url,x.label||'去点餐')+aTag(x.locker,'取餐柜','btn alt')+aTag(x.nav,'导航','btn alt')+aTag(x.menu,'参考菜单','btn alt')+'</div><div class="tiles">'+button('edit',x.id,saved?'编辑入口':'添加个人入口')+(saved?button('delete',x.id,x.key?'恢复校方入口':'删除自建餐厅'):'')+'</div>')
}
function edit(id='new'){
 modal('<h2>收藏点餐入口</h2><label for="pick">保存到</label><select id="pick"><option value="new">＋ 新建餐厅</option>'+items().map(x=>'<option value="'+x.id+'">'+esc(x.title)+'</option>').join('')+'</select><div id="form"></div>');
 $('pick').value=id;$('pick').onchange=()=>edit($('pick').value);
 const item=items().find(x=>x.id===id),own=!item?.key,old=db.custom[id]||{};
 let photo=old.photo||'';
 $('form').innerHTML=(own?'<label for="title">店名</label><input id="title" maxlength="60" placeholder="例如 商学院咖啡店" value="'+esc(old.title)+'"><label for="loc">位置（选填）</label><input id="loc" maxlength="60" value="'+esc(old.loc)+'">':'<p class="hint">沿用学校营业表和导航。个人入口可随时恢复为原来的入口。</p>')+
 '<label for="link">点餐网址或截图</label><input id="link" type="url" placeholder="https://" value="'+esc(old.url)+'" autocomplete="off"><div class="tiles"><label class="btn alt" for="cam">拍照识码</label><input type="file" id="cam" hidden accept="image/*" capture="environment"><label class="btn alt" for="album">从相册选图</label><input id="album" type="file" hidden accept="image/*"></div><p class="hint" id="tip">在本机识别，照片不会上传。微信小程序码可以作为图片保存。</p><div id="preview"></div><p class="warn" id="msg" role="alert"></p><button id="save" class="btn">保存并收藏</button>';
 function preview(){$('preview').innerHTML=photo?'<img alt="预览" class="pic" src="'+esc(photo)+'">':''}
 preview();$('link').oninput=()=>{photo='';preview()};
 async function scan(ev){
  const file=ev.target.files[0];if(!file)return;
  const root=$('save');root.disabled=true;$('tip').textContent='正在本机识别…';
  try{
   const img=new Image();img.src=URL.createObjectURL(file);try{await img.decode()}finally{URL.revokeObjectURL(img.src)}
   if(root!==$('save'))return;
   const canvas=document.createElement('canvas'),g=canvas.getContext('2d',{willReadFrequently:true});let found='';
   for(const size of [1500,840]){
    const scale=Math.min(1,size/Math.max(img.naturalWidth,img.naturalHeight));canvas.width=Math.round(img.naturalWidth*scale);canvas.height=Math.round(img.naturalHeight*scale);
    g.fillStyle='white';g.fillRect(0,0,canvas.width,canvas.height);g.drawImage(img,0,0,canvas.width,canvas.height);
    const pixels=g.getImageData(0,0,canvas.width,canvas.height);found=safe(jsQR(pixels.data,canvas.width,canvas.height)?.data);if(found)break
   }
   $('link').value=found;photo=found?'':canvas.toDataURL('image/png');preview();$('tip').textContent=found?'识别到 '+new URL(found).hostname+'，请核对网址与门店再保存。':'未识别到普通网址，保存时会保留图片。请确认图片只包含需要的点餐码。';
  }catch{if(root===$('save'))$('tip').textContent='图片读取失败，请换一张截图或直接粘贴网址。'}finally{root.disabled=false;ev.target.value=''}
 }
 $('cam').onchange=$('album').onchange=scan;
 $('save').onclick=()=>{
  const url=safe($('link').value.trim()),title=$('title')?.value.trim();
  if(own&&!title){$('msg').textContent='请填写店名';return}
  if(!url&&!photo){$('msg').textContent='请提供完整的 HTTP 或 HTTPS 网址，或选一张码图。';return}
  const key=id==='new'?'own-'+Date.now():id;
  const data={url,photo,label:photo?'查看码图':'个人入口',...(own?{title,loc:$('loc').value.trim()||'自存餐厅'}:{})};
  if(persist({custom:{...db.custom,[key]:data},fav:[...new Set([key,...db.fav])]})){$('sheet').close();$('query').value='';filter='fav';render();window.scrollTo(0,0)}
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button');if(!el)return;
 const {id,act,f}=el.dataset;if(f){filter=f;render();window.scrollTo(0,0);return}
 if(!act)return;
 const x=items().find(it=>it.id===id);if(!x)return;
 if(act==='fav')persist({...db,fav:db.fav.includes(id)?db.fav.filter(k=>k!==id):[...db.fav,id]});
 if(act==='detail')details(x);
 if(act==='edit')edit(id);
 if(act==='delete'&&confirm(x.key?'清除自存入口并恢复原始信息？':'删除这家自建餐厅和它的入口？')){const custom={...db.custom};delete custom[id];if(persist({custom,fav:db.fav.filter(k=>x.key||k!==id)}))$('sheet').close()}
});
$('query').oninput=render;$('day').onchange=()=>{chosen=$('day').value;render();window.scrollTo(0,0)};
$('add').onclick=()=>edit();$('refresh').onclick=sync;
$('about').onclick=()=>modal('<h2>关于餐厅码夹</h2><p>个人入口和收藏只保存在当前设备的当前浏览环境里，清除网站数据或更换网址可能会丢失。请先添加到主屏幕，再在主屏幕版中收藏。图片不上传，个人收藏不会自动跨设备同步。</p><p>学校营业表在打开、回到前台和跨日时更新。接单、临时变更请以商家为准。若上次没有该日数据，显示暂未公布。</p><p>非校方应用。资料来自港科大校园服务处。</p>');
function tick(){if(today()!==prevDay){prevDay=chosen=today();sync()}else render()}
setInterval(tick,30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();sync()}});
window.addEventListener('online',sync);
window.addEventListener('pageshow',e=>{if(e.persisted){tick();sync()}});
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
sync();
