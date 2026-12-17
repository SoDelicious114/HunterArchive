'use strict';
let externalSource=null,photoState=null,photoCache=new Map(),lastCode='';
const slotTitle=i=>'槽位 '+pad(i+1);
const slotInfo=x=>x?.active?slotTitle(x.i)+'　'+x.name+' · HR '+x.rank:slotTitle(x.i)+'　空槽位';
function slotView(){
 const cards=db.slots.map(x=>{
  const cur=x.i===db.slot;
  if(cur){const s=recordStats();x={...x,name:displayName(0),cat:displayName(1),rank:s.rank,play:s.play}}
  return '<section class="card slotPane '+(cur?'current':'')+'"><div class="between"><span class="slotTag">'+slotTitle(x.i)+'</span>'+(cur?'<span class="chip good">当前编辑</span>':x.active?'<small>已登记</small>':'<small>可用</small>')+'</div>'+
  (x.active?'<div class="slotID">'+crest(x.type)+'<h2 class="ell">'+esc(x.name)+'</h2><span>HR '+x.rank+'　·　'+esc(x.type)+'</span></div>'+
  '<div class="slotMeta"><p>游戏时间<b>'+Math.floor(x.play/3600)+' 时 '+Math.floor(x.play/60)%60+' 分</b></p><p>随从猫<b class="ell">'+esc(x.cat)+'</b></p><p>装备预设<b>'+x.gear+' 套</b></p></div><div class="grow"></div>'+
  (cur?btn('names','修改名字','Pencil','blue'):btn('selectSlot:'+x.i,'切换到此猎人','ArrowRightLeft','blue'))+btn('cloneSlot:'+x.i,'复制到其他槽位','Copy'):
  '<div class="blankSlot">'+ico('CircleDashed',45,1.3)+'<h3>空槽位</h3><p>可以复制本机猎人，或从其他存档导入角色。</p></div>'+btn('cloneSlot:'+db.slot+':'+x.i,'复制当前猎人到此处','Copy','light')+btn('importSlot:'+x.i,'导入到此处','FolderInput'))+'</section>'
 }).join('');
 return '<div class="between slotLead"><div><h2>本机猎人</h2><small>在这里切换编辑对象。游戏内上次使用的角色保持不变。</small></div>'+btn('importSlot','导入外部存档','FolderInput','blue')+'</div><div class="slotCards">'+cards+'</div><div class="card copyNote">'+glyph('ShieldCheck','#129279',22)+'<div><h3>复制前自动备份三个槽位</h3><p>迁移外貌、剧情进度、道具、装备和预设。保留目标槽身份、社交与相册，系统设置维持原状。还原备份会同时还原全部角色槽。</p></div>'+btn('go:backup','查看备份','History','light')+'</div>';
}
function checkPending(){
 if(pending.size)throw Error('请先保存或撤销已有更改，再切换、复制或导入角色。')
}
function importSlot(target){
 checkPending();
 externalSource=null;
 draft={to:target};
 modal('导入其他玩家的角色','<p>选择对方授权分享的 Steam 角色文件 <b>data001Slot.bin</b>。软件会先列出可选的来源角色，此时不会改动任何存档。</p>'+
 '<label for="steamSource">来源 Steam 数字 ID　·　可选</label>'+input('steamSource','text','','inputmode="numeric" maxlength="17" placeholder="从目录或同目录相册自动识别"')+
 '<div class="f-note">如果对方只分享了角色文件，且自动识别失败，请填写对方的 Steam 好友代码或 17 位 SteamID64。无需密码。ZIP 请先解压。</div>',buttons('readSource','选择角色文件'))
}
function transferDialog(from,to,external=null){
 checkPending();
 const sources=(external?.slots||db.slots).filter(x=>x.active);
 if(!sources.length)throw Error('来源文件中没有可用角色。');
 from=sources.find(x=>x.i===from)?.i??sources[0].i;
 const dest=db.slots.filter(x=>external||x.i!==from);
 to=dest.find(x=>x.i===to)?.i??dest.find(x=>!x.active)?.i??dest[0].i;
 const a=sources.find(x=>x.i===from),b=db.slots[to];draft={from,to,external};
 modal(external?.history?'从备份取回一个角色':external?'选择要导入的猎人':'复制猎人到其他槽位','<div class="ribbon">'+glyph(external?'FolderInput':'Copy','#327ae8',22)+'<div class="grow"><b>'+esc(external?.name||'本机角色存档')+'</b><small>'+(external?.foreign?'外部账号　·　只读来源文件':'来源角色保持不变')+'</small></div></div>'+
 '<label>来源猎人</label><select id="sourceSlot">'+sources.map(x=>opt(x.i,slotInfo(x),a.i)).join('')+'</select><label>目标位置</label><select id="destSlot">'+dest.map(x=>opt(x.i,slotInfo(x),to)).join('')+'</select>'+nameForCopy(a.name)+
 '<div class="f-note">'+esc(a.name)+(a.story?'　·　'+esc(a.story):'')+'　·　'+a.gear+' 套配装　·　'+Math.floor(a.play/3600)+' 小时<br>复制角色进度和装备，保留目标槽的身份、在线记录和相册。写入前自动备份全部角色。</div>'+
 (b.active?'<label class="danger" for="replaceName">将覆盖 '+slotTitle(to)+' 的进度，请输入「'+esc(b.name)+'」确认</label>'+input('replaceName','text','','autocomplete="off" placeholder="目标猎人的名字"'):'<p>将写入空的'+slotTitle(to)+'，其他槽位不变。</p>'),buttons('doTransfer',b.active?'备份并覆盖':'备份并复制'))
}
async function slotAction(k,z,q){
 if(k==='tryLook'){
  const empty=db.slots.filter(t=>!t.active);
  if(!empty.length)throw Error('没有空槽，试妆不会覆盖已有角色。');
  if(!pending.size)throw Error('请先调整外貌，或在造型图鉴中载入一份外观方案。');
  if([...pending.keys()].some(k=>!k.startsWith('face:')))throw Error('还包含其他更改。请先处理非外貌项，试妆只复制外貌调整。');
  modal('复制到空槽试妆','<p>将 '+esc(db.stats.name)+' 的存档进度与当前 '+pending.size+' 项外貌调整一起复制到空槽。原猎人的外貌不变。</p><label>试妆使用的空槽位</label><select id="trialSlot">'+empty.map(t=>opt(t.i,slotInfo(t),empty[0].i)).join('')+'</select>'+nameForCopy(db.stats.name)+'<div class="f-note">会创建一个实际角色，占用该槽位。保存后请在游戏的角色选择界面查看。建议离线检查，避免混淆同名角色。</div>',buttons('confirmTry','备份并创建试妆角色'));return
 }
 if(k==='confirmTry'){
  const to=+$('#trialSlot').value;
  return load('transfer',{to,from:db.slot,overwrite:null,hash:db.hash,confirm:to+1,newName:copyName(),trial:Object.fromEntries([...pending].map(([k,v])=>[k,v.value]))})
 }
 if(k==='selectSlot'){checkPending();return load('select',+z)}
 if(k==='cloneSlot')return transferDialog(+z,+q);
 if(k==='importSlot')return importSlot(+z);
 if(k==='readSource'){
  const to=draft.to,result=await request('pickSource',$('#steamSource').value.trim(),'选择并核对来源文件…');
  if(result){externalSource=result;transferDialog(undefined,to,result)}
  return
 }
 if(k==='doTransfer'){
  checkPending();const {to,from,external}=draft,b=db.slots[to],overwrite=$('#replaceName')?.value??null;
  if(b.active&&overwrite!==b.name)throw Error('目标猎人的名字不一致，未覆盖。');
  return load('transfer',{to,from,overwrite,hash:db.hash,confirm:to+1,newName:copyName(),token:external?.token})
 }
}
function currentLook(){
 const same=db.library.records.find(t=>t.match);
 return {key:db.library.id,name:displayName(0),code:same?.code||'',match:true,face:db.face.map(x=>x.val),i:-1}
}
function img(url,cls=''){
 return '<img class="'+cls+'" src="'+esc(url)+'" alt="猎人造型图片" draggable="false">'
}
const palette=r=>[2,3,4,...db.face.filter(x=>x.kind==='color'&&x.tab==='双眼').map(x=>x.i).slice(0,3)].filter(i=>Array.isArray(r.face?.[i])).map(i=>'<i style="background:'+hsvStyle(r.face[i])+'" title="'+esc(db.face[i].name)+'"></i>').join('');
async function thumb(key,i){
 const token=db.hash+'-'+db.slot+'-'+key+'-'+i;
 if(photoCache.has(token))return photoCache.get(token);
 const r=await api.call(i===null?'linked':'photo',i===null?{key}:i);
 if(r.value)photoCache.set(token,r.value);return r.value||null
}
function headlinePhoto(){
 return '<div class="card realHead"><button class="realShot" data-a="showLook:-1" id="hunterShot">'+ico('Eye',24)+'</button><div class="grow"><small id="shotSource">造型照片</small><h2>'+esc(displayName(0))+'</h2><p>实拍用于对照。修改参数后，需在游戏中查看渲染效果。</p><div class="row wrap">'+btn('showLook:-1','查看实拍','Eye','light')+btn('go:gallery','查看捏脸码','Search','btn')+'</div></div></div>'
}
async function fillPhotos(){
 const loaded=db,shot=$('#hunterShot'),label=$('#shotSource');
 if(shot){
  let url=await thumb(db.library.id,null),source='此造型的关联照片';
  if(!url&&loaded.photos.length){url=await thumb('',0);source='游戏相册 · 历史实拍'}
  if(loaded!==db||!shot.isConnected)return;
  label.textContent=url?source:'尚未关联实拍';
  if(url)shot.innerHTML=img(url)+ico('Maximize2',16);
  else shot.innerHTML=ico('FilePlus',24)+' 添加图片'
 }
 for(const el of $$('[data-photo]')){
  if(loaded!==db||!el.isConnected)return;
  const src=await thumb('',+el.dataset.photo);if(src)el.innerHTML=img(src)
 }
 for(const el of $$('[data-lookkey]')){
  if(loaded!==db||!el.isConnected)return;
  const src=await thumb(el.dataset.lookkey,null);if(src)el.innerHTML=img(src)
 }
}
function galleryPage(){
 const records=db.library.records;
 const look=r=>'<button class="card facecard" data-a="showLook:'+r.i+'"><div class="colorLine" data-lookkey="'+r.key+'">'+palette(r)+'</div><div class="lookline"><b class="ell">'+pad(r.i+1)+'　'+esc(r.name)+'</b><small>'+(r.match?'当前造型':r.saved)+'</small></div><small class="facecode">'+esc(r.code||'查看本机参数')+'</small></button>';
 return '<div class="card codeForm"><h2>查看分享的捏脸码</h2><div class="row">'+input('designCode','text',lastCode,'maxlength="12" placeholder="12 位字母和数字，区分大小写" autocomplete="off" spellcheck="false"')+btn('findCode','查本机','Search','light')+btn('webCode','查公开配图','ExternalLink','blue')+'</div><small>公开查询只会将输入的代码发送至 GamerTW，不上传存档。图库未收录的造型可在游戏内下载后取景。</small></div>'+
 '<div class="between galleryTitle"><h2>游戏相册 <small>　'+db.photos.length+' 张有效实拍</small></h2>'+btn('showLook:-1','当前猎人 · 关联照片','Eye','light')+'</div>'+
 (db.photos.length?'<div class="photoStrip">'+db.photos.map(x=>'<button data-a="openPhoto:'+x.i+'"><div data-photo="'+x.i+'"></div><small>'+date(x.time,true)+'</small></button>').join('')+'</div>':'<div class="notice">这个槽位还没有游戏内照片，可在「当前猎人」中导入截图或直接从游戏窗口取景。</div>')+
 '<div class="between galleryTitle"><h2>本机外观方案 <small>　'+records.length+' / 36</small></h2><small>色点为方案配色，关联图片后显示实拍</small></div>'+
 (records.length?'<div class="lookcards">'+records.map(look).join('')+'</div>':empty('没有可读取的造型',db.library.unknown?'系统档格式不匹配。':'先在游戏中保存外观方案。','Palette'))
}

function lookRecord(i){return i===-1?currentLook():db.library.records.find(x=>x.i===i)}
function showPreview(){
 const {r,pic,caption,linked,photo,web}=photoState,has=r.face?.length===119,mine=r.i===-1;
 const title=r.i===-3?r.name:mine?'当前猎人 · '+r.name:r.i>=0?'外观方案 '+pad(r.i+1)+' · '+r.name:'分享的造型';
 const values=has?'<details class="lookValues"><summary>展开 '+r.face.length+' 项参数，比较当前猎人</summary>'+db.face.map((x,i)=>'<div><span>'+x.name+'</span><small>'+faceValue(x.val)+' → <b>'+faceValue(r.face[i])+'</b></small></div>').join('')+'</details>':'';
 const frame=pic?'<div class="panImage">'+img(pic)+'</div><div class="between panBar"><small>'+esc(caption)+'</small><div class="row">'+ib('zoomOut','Minus','缩小')+btn('fitPic','适应窗口','','link')+ib('zoomIn','Plus','放大')+'</div></div>':
 '<div class="noShot"><div class="colorLine">'+palette(r)+'</div><h3>'+(has?'此方案尚未关联实拍':'还没有匹配的图片')+'</h3><p>'+esc(caption||'可导入游戏截图，或打开游戏里的造型预览再点「游戏取景」。')+'</p></div>';
 modal(title,'<div class="previewTop">'+(r.code?'<b class="facecode">'+esc(r.code)+'</b>'+ib('copyLookCode','Copy','复制捏脸码')+btn('lookupLook','查公开配图','ExternalLink','light','title="仅将此代码发送到 GamerTW 公开图库"'):'<small>'+esc(slotTitle(db.slot))+'　·　本机外貌</small>')+'<div class="grow"></div>'+btn('attachShot','导入截图','FolderOpen')+btn('snapGame','游戏取景','Focus','light','title="只读取正在运行的游戏窗口画面"')+'</div>'+frame+
 (web?'<small class="webNote">来源　GamerTW 玩家分享图。代码是否仍可下载以游戏内为准。</small>':'')+
 (r.code?'<small class="webNote">查公开配图会将此码发送至 GamerTW。未收录时，可在游戏「下载外观方案」中输入该码，打开预览再取景。</small>':'')+
 (mine&&db.photos.length?'<div class="miniPhotos">'+db.photos.map(t=>'<button data-a="useShot:'+t.i+'" class="'+(t.i===photo?'sel':'')+'"><div data-photo="'+t.i+'"></div></button>').join('')+'</div>':'')+
 values,
 (pic&&linked?btn('forgetShot','取消关联','X','link'):pic?btn('pinShot','关联到此造型','Pin','light'):'')+'<div class="grow"></div>'+btn('dismiss','关闭')+(!mine&&has?btn('useFace','载入可编辑参数','ArrowRight','blue'):''),true);
 fillPhotos();enableZoom()
}
function enableZoom(){
 const box=$('.panImage');if(!box)return;
 let down=false,ox,oy;
 box.onpointerdown=e=>{down=true;box.setPointerCapture(e.pointerId);ox=e.clientX+box.scrollLeft;oy=e.clientY+box.scrollTop};
 box.onpointermove=e=>{if(down){box.scrollLeft=ox-e.clientX;box.scrollTop=oy-e.clientY}};
 box.onlostpointercapture=()=>down=false;box.ondblclick=()=>zoomPic(photoState.zoom>1?0:2)
}
function zoomPic(delta){
 const box=$('.panImage');if(!box)return;
 const ratio=delta?Math.min(6,Math.max(1,(photoState.zoom||1)+delta)):1;photoState.zoom=ratio;
 const im=box.querySelector('img');im.style.width=im.style.height=ratio*100+'%';box.scrollLeft=(box.scrollWidth-box.clientWidth)/2;box.scrollTop=(box.scrollHeight-box.clientHeight)/2
}
async function preview(r,photo=null){
 const state=photoState={r,pic:null,caption:r.caption||'',linked:false,photo,zoom:1};
 if(photo===null){
  state.pic=await thumb(r.key,null);
  if(state.pic){state.linked=true;state.caption='本机关联图片'}
  else if(r.i===-1&&db.photos.length)state.photo=0
 }
 if(state.photo!==null){state.pic=await thumb('',state.photo);state.caption='相册历史实拍　'+date(db.photos[state.photo].time,true)}
 if(state===photoState)showPreview()
}
async function lookupLook(){
 const state=photoState;let result;
 try{result=await request('lookup',state.r.code,'正在查找 GamerTW 玩家分享图…')}
 catch(e){if(!state.pic){state.caption=e.message;showPreview()}else toast(e.message);return}
 if(photoState!==state)return;
 Object.assign(state,{pic:result.src,caption:'玩家分享图　·　'+state.r.code,web:true,photo:null,linked:false,zoom:1});showPreview()
}
async function galleryAction(k,z){
 if(k==='showArmor'){
  const t=db.looks[+z];const b=new TextEncoder().encode('look-'+t.key+'-'+t.id);
  const id=[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(n=>n.toString(16).padStart(2,'0')).join('');
  await preview({i:-3,key:id,name:t.name+' · '+t.type,caption:'请在游戏里打开这件装备的外观，点击「游戏取景」或导入截图，关联后可在这里查看。'});return
 }
 if(k==='showLook'||k==='openPhoto')return preview(lookRecord(k==='openPhoto'?-1:+z),k==='openPhoto'?+z:null);
 if(k==='findCode'||k==='webCode'){
  lastCode=$('#designCode').value.trim();
  if(!/^[A-Za-z0-9]{12}$/.test(lastCode))throw Error('请输入 12 位捏脸码，注意区分大小写。');
  const match=db.library.records.find(x=>x.code===lastCode);
  await preview(match||{i:-2,key:lastCode,name:'外部造型',code:lastCode});
  if(k==='webCode')return lookupLook();
  if(!match&&!photoState.pic){photoState.caption='本机未保存这个码，可查询公开配图或在游戏内下载方案。';showPreview()}
  return
 }
 const state=photoState,r=state.r;
 if(k==='lookupLook')return lookupLook();
 if(k==='copyLookCode'){await request('copyCode',r.code,'正在复制…');return toast('已复制捏脸码')}
 if(k==='useShot')return preview(r,+z);
 if(k==='zoomIn'||k==='zoomOut'||k==='fitPic')return zoomPic(k==='fitPic'?0:k==='zoomIn'?0.5:-0.5);
 if(k==='attachShot'||k==='snapGame'){
  const src=await request(k==='snapGame'?'snapGame':'choosePicture',null,k==='snapGame'?'只取《荒野》游戏窗口的当前画面…':'选择要查看的截图…');
  if(!src)return;
  Object.assign(state,{pic:src,caption:k==='snapGame'?'游戏窗口实拍':'本地导入的截图',web:false,photo:null,linked:false,zoom:1});showPreview();return
 }
 if(k==='pinShot'||k==='forgetShot'){
  const link=k==='pinShot';
  await request(link?'link':'unlink',{key:r.key,src:link?state.pic:null},'正在更新本地关联…');
  photoCache.clear();draw();await preview(r);toast(link?'已关联到这份造型，照片仅保存在本机':'已解除本地关联，原图保留');return
 }
 if(k==='useFace'){
  if(r.face.length!==db.face.length||!db.face.length)throw Error('外貌版本不匹配。');
  let count=0,skip=0;
  for(const f of db.face){
   const x=r.face[f.i],ok=f.kind==='color'?Array.isArray(x)&&x.length===3&&x.every((v,j)=>Number.isFinite(v)&&v>=0&&v<=(j?100:359)):Number.isFinite(x)&&x>=f.min&&x<=f.max&&(f.kind!=='style'||Number.isInteger(x)&&f.val<100);
   if(!ok){skip++;continue}
   stage('face:'+f.i,f.val,x,f.tab+' · '+f.name,faceValue(f.val)+' → '+faceValue(x),true);
   if(pending.has('face:'+f.i))count++
  }
  dismiss();sync();move('face');toast('已载入 '+count+' 项差异'+(skip?'，跳过 '+skip+' 个受保护或越界值':'')+'。保存前可撤销。')
 }
}
const slotActions=['tryLook','confirmTry','selectSlot','cloneSlot','importSlot','readSource','doTransfer'];
const galleryActions=['showArmor','showLook','openPhoto','findCode','webCode','lookupLook','copyLookCode','useShot','zoomIn','zoomOut','fitPic','attachShot','snapGame','pinShot','forgetShot','useFace'];

