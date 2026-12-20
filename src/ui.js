'use strict';
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s)),api=window.hunter;
const esc=s=>String(s??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
function ico(name,n=18,w=1.8){return '<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICONS[name]||ICONS.CircleHelp).map(([tag,a])=>'<'+tag+' '+Object.entries(a).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'}
const glyph=(n,c='#337aec',sz=20)=>'<span class="glyph" style="--tone:'+c+'">'+ico(n,sz)+'</span>';
const btn=(a,text,icon='',cls='btn',extra='')=>'<button class="'+cls+'" data-a="'+a+'" '+extra+'>'+(icon?ico(icon,16):'')+text+'</button>';
const ib=(a,icon,title)=>btn(a,'',icon,'icon','title="'+esc(title)+'" aria-label="'+esc(title)+'"');
const pad=n=>String(n).padStart(2,'0'),num=n=>Number(n).toLocaleString('zh-CN'),date=(n,full=false)=>{const d=new Date(n);return (full?d.getFullYear()+'-':'')+pad(d.getMonth()+1)+'-'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes())+(full?':'+pad(d.getSeconds()):'')};
const group={hunters:['所有角色','Search'],honor:['荣誉与档案','Crown'],records:['狩猎记录','ChartNoAxesCombined'],slots:['角色槽位','SquareStack'],gallery:['造型图鉴','BookOpen'],face:['猎人外貌','Palette'],forge:['装备加工屋','Hammer'],home:['猎人概览','LayoutDashboard'],item:['道具箱','PackageOpen'],gem:['装饰品','Gem'],look:['装备幻化','Shirt'],gear:['装备预设','Swords'],bag:['道具预设','Backpack'],wheel:['快捷轮盘','Aperture'],auto:['自动调合','FlaskConical'],backup:['备份与还原','History']};
const color={素材:'#387ad6',弹药:'#d48129',消耗品:'#18997b',兑换品:'#9465cf',防具:'#347bc6',武器:'#955bdd',随从:'#d2802c'};
const icon={素材:'Boxes',弹药:'Crosshair',消耗品:'FlaskConical',兑换品:'Coins',防具:'Shirt',武器:'Swords',随从:'Cat'};
let db=null,view='hunters',query='',filter='全部',mode='',page=0,pending=new Map(),toastTimer,busy=false,draft=null,rows=[],items,gems,limit=38;
const G=(key,orig)=>pending.get(key)?.value??orig;
const opt=(v,text,s)=>'<option value="'+esc(v)+'" '+(String(v)===String(s)?'selected':'')+'>'+esc(text)+'</option>';
const input=(id,type,value,extra='')=>'<input id="'+id+'" type="'+type+'" value="'+esc(value)+'" '+extra+'>';
const txt=(o,name)=>esc(o?.name||name||'未登记');
const empty=(msg,sub='',icon='CircleCheck',a='')=>'<div class="card empty">'+ico(icon,34,1.5)+'<h3>'+esc(msg)+'</h3><p>'+esc(sub)+'</p>'+a+'</div>';
function toast(text){clearTimeout(toastTimer);$('#toast').textContent=text;$('#toast').classList.add('open');toastTimer=setTimeout(()=>$('#toast').classList.remove('open'),3800)}
function stage(key,raw,value,name,desc,quiet=false){
 if(JSON.stringify(raw)===JSON.stringify(value))pending.delete(key);
 else pending.set(key,{value,name,desc});
 if(!quiet)sync()
}
function sync(){
 api.window(pending.size?'dirty':'clean');
 const el=$('#head [data-a="review"]');
 if(!el)return shell();
 el.disabled=!pending.size;el.innerHTML=ico('Save',16)+(pending.size?'查看更改 · '+pending.size:'保存更改');
 const active=$('nav button.active');
 if(active){active.querySelector('.navdot')?.remove();if([...pending.keys()].some(k=>k.startsWith(view+':')||presetDirty(view,k)||view==='records'&&recordChange(k)||view==='honor'&&hChange(k)||view==='home'&&(k.startsWith('stat:')||k.startsWith('name:'))))active.insertAdjacentHTML('beforeend','<i class="navdot"></i>')}
}
function shell(){
 const night=document.documentElement.classList.contains('night');
 $('#bar').innerHTML='<small>'+ico('HardDrive',14)+'STEAM　/　MONSTER HUNTER WILDS</small>'+ib('theme',night?'Sun':'Moon',night?'浅色外观':'深色外观')+ib('min','Minus','最小化')+ib('max','Square','切换窗口大小')+ib('close','X','关闭');
 const nav=k=>btn('go:'+k,group[k][0]+([...pending.keys()].some(q=>q.startsWith(k+':')||presetDirty(k,q)||k==='records'&&recordChange(q)||k==='honor'&&hChange(q)||(k==='home'&&(q.startsWith('stat:')||q.startsWith('name:'))))?'<i class="navdot"></i>':''),group[k][1],k===view?'active':'',(!db&&k!=='hunters')?'disabled':'');
 const cap=s=>'<div class="navcap">'+s+'</div>';
 $('#nav').innerHTML=nav('hunters')+nav('home')+nav('records')+nav('honor')+nav('slots')+nav('face')+nav('gallery')+cap('物品管理')+['item','gem','look','forge'].map(nav).join('')+cap('狩猎配置')+['gear','bag','wheel','auto'].map(nav).join('')+cap('存档管理')+nav('backup');
 $('#sidefoot').innerHTML='<button data-a="settings">'+glyph('Settings2','#627793',17)+'<div class="grow ell">设置与存档<small>'+(db?esc(displayName(0))+' · '+slotTitle(db.slot):'本机 Steam')+'</small></div>'+ico('ChevronRight',15)+'</button>';
 const state=db?.game==='idle'?'游戏已退出':db?.game==='running'?'游戏运行中':'进程待确认';
 $('#head').innerHTML='<h1>'+group[view][0]+'</h1><div class="actions">'+(db?'<span class="indicator '+(db.game==='idle'?'':'warn')+'">'+state+'</span>':'')+(view==='hunters'?'':ib('refresh','RefreshCw','重新读取存档'))+btn('review',pending.size?'查看更改 · '+pending.size:'保存更改','Save','blue',pending.size?'':'disabled')+'</div>';
}
function modal(title,body,foot='',wide=false){
 $('#layer').innerHTML='<div class="sheet '+(wide?'wide':'')+'" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><div class="ct"><h2>'+esc(title)+'</h2>'+ib('dismiss','X','关闭')+'</div><div class="sc">'+body+'</div>'+(foot?'<footer>'+foot+'</footer>':'')+'</div>';
 $('main').inert=true;$('#side').inert=true;
}
const buttons=(a,title='加入更改')=>btn('dismiss','取消','','')+btn(a,title,'','blue');
function dismiss(){draft=null;$('#layer').innerHTML='';$('main').inert=false;$('#side').inert=false}
async function request(action,payload,text){
 if(busy)return;
 busy=true;$('#wait span').textContent=text;$('#wait').hidden=false;
 try{const r=await api.call(action,payload);if(r.error)throw Error(r.error);return r.value}
 finally{busy=false;$('#wait').hidden=true}
}
async function load(action,payload=null){
 const text=({select:'正在切换角色…',transfer:'备份并核对三个角色槽…',read:'正在核对本机存档…',openHunter:'正在读取选定的猎人…',save:'备份、保存并重新校验…',restore:'正在备份当前进度并还原…'})[action];
 try{
 const next=await request(action,payload,text);if(!next)return;
 db=next;photoState=null;externalSource=null;lastCode='';photoCache.clear();
 if(action==='openHunter'||action==='select'||action==='transfer'){view=action==='openHunter'?'home':'slots';$('#body').scrollTop=0;filter='全部';page=0;query='';mode=''}
 items=new Map(db.items.map(x=>[x.id,x]));
 for(const r of db.recipes)if(db.craft.includes(r.id))items.set(10000+r.id,{id:10000+r.id,name:'调合·'+items.get(r.result).name,recipe:r});gems=new Map(db.gems.map(x=>[x.id,x]));pending.clear();startLayout();dismiss();sync();draw();
 if(action==='transfer'||action==='select')toast((action==='transfer'?'已备份并写入':'当前编辑')+slotTitle(db.slot)+' · '+db.stats.name);
 if(action==='save'&&view==='hunters')await findHunters();
 if(action==='save'||action==='restore')toast(action==='save'?'已备份原档，写入并回读校验通过':'已还原角色进度，原进度已备份');
 }catch(e){if(action==='openHunter'){finderError=e.message;draw()}else toast(e.message)}
}
function move(k){if(k==='honor')return hMove('scale');view=k;page=0;query='';filter='全部';mode='';draw();$('#body').scrollTop=0}
function draw(){
 shell();const area=$('#body');
 if(view==='hunters'||!db){area.innerHTML=hunterFinder();return}
 if(view==='home')area.innerHTML=sourceBar()+home();
 else if(view==='honor'){area.innerHTML=honorPage();hResults()}
 else if(view==='records'){area.innerHTML=recordPage();recList()}
 else if(view==='slots')area.innerHTML=sourceBar()+slotView();
 else if(view==='face'){area.innerHTML=headlinePhoto()+facePage();fillPhotos()}
 else if(view==='gallery'){area.innerHTML=galleryPage();fillPhotos()}
 else if(view==='forge'){area.innerHTML=workHeader();forgeResults()}
 else if(view==='backup')area.innerHTML=backup();
 else {area.innerHTML=tools()+'<div id="results"></div>';showResults()}
}
function home(){
 const s=recordStats(),hrs=Math.floor(s.play/3600),mins=Math.floor(s.play/60)%60;
 const st=(n,k,a,x)=>'<div>'+btn('record:'+a,'<b>'+num(n)+(x||'')+'</b><span>'+k+' '+ico('Pencil',11)+'</span>','','recQuick')+'</div>';
 const val=(i,label,icon,tone,v)=>btn(i===2?'hTab:medal':'stat:'+i,glyph(icon,tone,25)+'<div><small>'+label+'</small><b>'+v+'</b></div><div class="edit">'+ico('Pencil',15)+'</div>','','card stat');
 const shortcut=(a,img,tone,label,info)=>'<button class="srow" data-a="'+a+'">'+glyph(img,tone)+'<div class="grow"><b>'+label+'</b><small>'+info+'</small></div>'+ico('ChevronRight',16)+'</button>';
 const last=db.backups[0];
 return '<div class="home"><div class="hero"><div class="kicker">HUNTER PROFILE　 /　'+slotTitle(db.slot)+'</div><div class="identity"><h2 class="'+(NameRules.width(displayName(0))>12?'longName':'')+'" title="'+esc(displayName(0))+'">'+esc(displayName(0))+'</h2><button class="hr" data-a="record:rank" title="修改猎人等级">HR '+s.rank+' '+ico('Pencil',12)+'</button>'+btn('names','改名','Pencil','editNames')+'</div><div class="companions">'+ico('Cat',16)+'<span>'+esc(displayName(1))+'</span><i></i>'+ico('Bird',16)+'<span>'+esc(displayName(2))+'</span></div><div class="hnums">'+st(hrs,'游戏时长','time','<em>时</em> '+mins+'<em>分</em>')+st(s.quests,'完成任务','quest')+st(s.kills+s.captures,'大型怪物狩猎','all')+'</div></div>'+
 '<div class="stats">'+val(0,'金钱 · z','Coins','#c98a25',num(G('stat:0',s.money)))+val(1,'公会点数','Compass','#009786',num(G('stat:1',s.points)))+val(2,'猎人勋章','Medal','#8163d9',hMedals()+'<em> / 50</em>')+'</div>'+
 '<div class="lower"><div class="card"><div class="ct"><h2>常用操作</h2></div>'+
 shortcut('quick:item','Boxes','#3379ed','补充道具与素材','查看箱内数量，按筛选结果批量补充')+
 shortcut('quick:gem','Gem','#8c61dc','补齐装饰品','已镶嵌的珠子计入持有总数')+
 shortcut('go:gear','Swords','#c27f30','管理装备预设',presetRows('gear').length+' 套装备　·　'+presetRows('bag').length+' 套道具组合')+'</div>'+
 '<div class="card protect"><div class="ct"><h2>存档保护</h2>'+btn('go:backup','备份记录','ChevronRight','link')+'</div><div class="safe">'+glyph('ShieldCheck','#099976',23)+'<div><strong>存档校验通过</strong><small>每次写入前，自动备份完整存档</small></div></div>'+
 '<div class="fline"><span>最近存档</span><span>'+date(db.time,true)+'</span></div><div class="fline"><span>最近备份</span><span>'+(last?date(last.time,true):'还没有应用内备份')+'</span></div><div class="grow"></div>'+btn('backnow','立即备份','Archive','btn')+'</div></div>'+
 '<div class="clip"><span>当前武器　'+esc(s.weaponType)+' · '+esc(s.weapon)+'</span><span>讨伐 '+s.kills+'　/　捕获 '+s.captures+'</span></div></div>';
}
function backup(){
 return '<div class="row wrap" style="margin-bottom:18px">'+btn('backnow','立即备份','Archive','blue')+btn('dest','打开备份文件夹','FolderOpen')+btn('source','打开存档位置','HardDrive')+'</div><div class="notice">'+ico('ShieldCheck',16)+'「取回角色」可单独复制一个角色。「还原」会替换三个角色槽。操作前均会备份。</div>'+
 (db.backups.length?'<div class="card collection">'+db.backups.map(x=>'<div class="entry">'+glyph('FileClock','#3278e6')+'<div class="grow"><b>'+date(x.time,true)+'　'+esc(x.kind)+'</b><small>'+esc(x.name)+'　·　存档时间 '+date(x.sourceTime,true)+'　·　'+x.hash.slice(0,10)+'</small></div>'+btn('hHistory:'+x.id,'取回角色','Copy','light')+(x.hash===db.hash?'<span class="chip good">与当前一致</span>':btn('revert:'+x.id,'还原','RotateCcw'))+'</div>').join('')+'</div>':empty('还没有备份','点击「立即备份」保存角色、系统和相册。操作不会改变当前进度。','Archive'));
}
function tools(){
 const modes={item:['全部','素材','消耗品','弹药','兑换品'],gem:['全部','武器','防具'],look:['全部','防具','武器','随从'],gear:['全部',...db.forge.types],auto:['全部','消耗品','弹药'],wheel:['全部','当前轮盘','备用轮盘'],bag:['全部','已登记']};
 const choice={item:['所有库存','尚未持有','箱内少于 10','仅看可编辑'],gem:['所有数量','尚未持有','合计少于 10','一级孔','二级孔','三级孔'],look:['所有状态','未解锁','已解锁'],auto:['所有配方','已开启','已关闭','仅手动']};
 const tips={item:'修改箱内数量，随身物品不变。固定、支给、无限及指定保护物品已锁定。',gem:'数量框编辑箱内存量。批量补齐按箱内与实物装备已镶嵌数量的合计计算。',look:'收录可核对的常规外观，只开放解锁。排除 DLC 与存档特典。',auto:'获取新材料时触发。使用已有材料补弹仍需手动调合或在用尽时再次选弹。',gear:'在「整理预设」移动、排序或删除。编辑配装会自动补齐缺少的装饰品和选中的装备。',bag:'编辑后自动补足携带量。可用「补缺」检查全部预设，所有组合共用弹药袋。',wheel:'可整理当前盘和备用盘。道具、弹药及已校准的调合材料按携带上限补齐。'};
 let act=view==='wheel'?btn('calibrate',db.craft.length?'全部调合 · 已校准':'校准全部调合','FlaskConical'):['item','gem','look','auto'].includes(view)?btn('bulk',view==='look'?'解锁筛选项':view==='auto'?'批量设置':'批量补齐','SlidersHorizontal'):'';
 if(presetKinds.includes(view))act+=presetButton();
 const select=choice[view]?'<select aria-label="筛选状态" id="mode">'+choice[view].map((x,i)=>opt(i||'',x,mode)).join('')+'</select>':'';
 const tabs=view==='gear'?'<select id="kind" aria-label="武器类别">'+modes.gear.map(x=>opt(x,x,filter)).join('')+'</select>':'';
 return '<div class="notice">'+ico('Info',15)+tips[view]+'</div><div class="tool"><div class="find">'+ico('Search',17)+input('query','search',query,'placeholder="搜索名称、关键词或编号" autocomplete="off"')+'</div>'+tabs+select+act+'</div><div class="tabs">'+(tabs?'':modes[view].map(x=>btn('tab:'+x,x,'',filter===x?'sel':'')).join(''))+'<div class="grow"></div><small id="total"></small></div>';
}
const bagVal=x=>({name:x.name,items:x.items}),whVal=x=>({name:x.name,items:x.items}),gearVal=x=>({name:x.name,refs:x.parts.map(p=>p.ref),parts:x.parts.map(t=>t.gems)});
const kindVal=(k,r)=>k==='bag'?bagVal(r):k==='gear'?gearVal(r):whVal(r);
const entry=(k,i)=>k==='bag'?db.bags[i]:k==='wheel'?db.wheels[i]:gearAt(i);
const fullName=x=>x?.name||'空位';
function matches(){
 const q=query.toLowerCase().trim(),has=(...a)=>!q||a.some(t=>String(t??'').toLowerCase().includes(q));
 const list=presetKinds.includes(view)?presetRows(view):({item:db.items,gem:db.gems,look:db.looks,auto:db.recipes})[view];
 return list.filter(x=>{
  let group=x.group;
  if(view==='item'||view==='gem'){
   const inv=view==='item',v=G(view+':'+x.id,x.q),sum=v+(inv?x.held:x.worn);
   if(mode==='1'&&sum||mode==='2'&&(inv?v:sum)>=10||inv&&mode==='3'&&!x.ok||!inv&&+mode>=3&&x.level!==+mode-2)return false;
   if(inv&&!x.ok&&!x.held&&!x.q&&!x.found&&!query)return false;
   if(!has(x.id,x.name,x.desc,x.skill))return false
  }else if(view==='look'){
   const live=G('look:'+x.i,x.owned);if(mode==='1'&&live||mode==='2'&&!live||!has(x.name,x.kind,x.type))return false;
  }else if(view==='auto'){
   const cur=G('auto:'+x.id,x.on),result=items.get(x.result);group=result?.group;
   if(mode==='1'&&!cur||mode==='2'&&(!x.enabled||cur)||mode==='3'&&x.enabled||!has(result?.name,...x.need.map(i=>items.get(i)?.name)))return false;
  }else{
   const v=G(view+':'+x.i,kindVal(view,x)),id=view==='wheel'&&x.i>=8?x.i-7:x.i+1;
   const pieces=view==='gear'?displayParts(x,v):null;
   group=view==='gear'?pieces[0].type:view==='wheel'?(x.i<8?'当前轮盘':'备用轮盘'):v.name?'已登记':'空位';
   if(/^\d+$/.test(q)){if(id!==+q)return false}
   else if(!has(v.name,group,...(view==='gear'?pieces.map(t=>t.name):v.items.map(z=>items.get(view==='bag'?z[0]:z)?.name))))return false;
  }
  return filter==='全部'||group===filter;
 })
}
function changeVal(x,k,n,q=false){
 const v=Number(n);if(!Number.isInteger(v)||v<1||v>9999)throw Error('箱内数量请填写 1 至 9999 的整数。');
 stage(k+':'+x.id,x.q,v,x.name,'箱内数量　'+x.q+' → '+v,q)
}
function tableRow(x){
 const k=view,id=k==='look'?x.i:x.id,key=k+':'+id;
 let mid,tail='',kind='',symbol='',tint;
 if(k==='look'){
  mid='<b>'+txt(x)+'</b><small>'+esc(x.kind)+'　·　'+esc(x.type)+'</small>';symbol=icon[x.group];tint=color[x.group];
  tail=btn('showArmor:'+id,'实拍','Eye','light')+(x.owned?'<span class="chip good">已解锁</span>':pending.has(key)?btn('un:'+key,'撤销解锁','Undo2','light'):btn('unlock:'+id,'解锁','LockKeyhole','btn'));
 }else if(k==='auto'){
  const a=items.get(x.result),on=G(key,x.on);symbol=icon[a.group];tint=color[a.group];
  mid='<b>'+txt(a)+' ×'+x.qty+'</b><small>'+x.need.map(t=>txt(items.get(t))).join(' ＋ ')+'</small>';
  tail=x.enabled?btn('toggle:'+id,'','','toggle '+(on?'on':''),'role="switch" aria-label="'+txt(a)+'" aria-checked="'+on+'"'):'<span class="chip">仅手动</span>';
 }else{
  const n=G(key,x.q),iv=k==='item',locked=iv&&!x.ok;
  symbol=iv?icon[x.group]:'Gem';tint=color[x.group];kind=iv?x.group:x.group+' · '+x.level+' 级孔';
  const info=iv?(x.desc||x.group).replace(/<[^>]*>/g,'').replaceAll('\n',' '):x.skill;
  mid='<b>'+txt(x)+'</b><small class="ell" title="'+esc(info)+'">'+esc(info)+'</small>';
  tail='<div class="meta">'+kind+'</div><div class="meta">'+(iv?'随身 '+(x.inf?'∞':x.held):'镶嵌 '+x.worn+' · 共 '+(n+x.worn))+'</div><div class="qty">'+(locked?'<span class="chip" style="width:88px;text-align:center">'+ico('Lock',12)+'　'+(x.inf?'∞':x.q)+'</span>':input('n'+id,'number',n,'min="1" max="9999" data-qty="'+id+'" aria-label="'+txt(x)+'箱内数量"'))+
 (pending.has(key)?ib('un:'+key,'Undo2','恢复原数值'):locked?'<span class="icon"></span>':ib('add:'+id,'Plus','增加 1'))+'</div>';
 }
 return '<div class="entry '+(pending.has(key)?'editing':'')+'">'+glyph(symbol||'Box',tint,19)+'<div class="grow">'+mid+'</div>'+tail+'</div>';
}
const silhouettes={
 '大剑':'M8 4L28 1 31 23 26 39 21 43 16 43 10 35Z M4 42H34V47H4Z M16 48H22V64H16Z',
 '太刀':'M37 0Q29 32 19 46L12 44Q25 28 37 0Z M5 40L26 48 24 51 3 43Z M9 46L15 49 7 64 1 62Z',
 '双剑':'M9 3L15 14 14 38 11 43 6 37 5 14Z M3 41H19V45H3Z M8 46H13V62H8Z M30 0L36 13 34 37 29 43 25 37 24 14Z M22 41H38V45H22Z M27 46H32V62H27Z',
 '单手剑':'M11 0L17 13V32H6V13Z M2 33H23V37H2Z M9 38H14V57H9Z M29 26L40 32V48L29 61 18 48V32Z',
 '大锤':'M1 7L9 1 33 4 40 14 36 28 5 25 0 19Z M17 27H25L21 62H12Z',
 '狩猎笛':'M5 0Q22 7 36 1L32 16 25 36H15L9 17Z M13 37H27V40H13Z M17 42H23V62H17Z M30 19L39 15V28L27 33Z',
 '长枪':'M14 0L23 37 6 37Z M4 39H24V43H4Z M11 45H17V64H11Z M31 20L40 28V42L30 56 22 45 25 29Z',
 '铳枪':'M6 3L18 0 23 33 18 41H6Z M3 38H24V43H3Z M9 45H16V63H9Z M29 17L40 25 38 45 28 55 22 48 24 27Z',
 '斩斧':'M19 0L26 15 40 11 38 27 29 37 22 31 18 64 11 64 15 33 1 40 6 20 15 17Z',
 '盾斧':'M18 0L25 17 31 5 40 21 33 38 22 34 21 61 14 62 15 35 5 41 0 25 6 14 11 21Z',
 '操虫棍':'M17 0L24 15 20 26 22 63 16 63 14 25 10 14Z M26 15L38 7 40 20 30 30 25 23Z',
 '弓':'M8 1Q45 22 31 40L8 63 21 39 26 31 21 21Z M8 5H10V59H8Z M1 30H32V33H1Z M31 27L40 31 31 36Z',
 '轻弩':'M13 1H21V15L26 20 24 37 19 42V63H11L13 41 6 34 8 19H13Z M26 18H35V36H26Z M9 20L0 14V34L8 29Z',
 '重弩':'M10 1H29V8H10Z M12 10H27V26L38 21 36 43 26 38 22 58 10 64 13 43 3 41 1 22 11 27Z'
};
function crest(type){
 const path=silhouettes[type];if(!path)return glyph('Swords');
 return '<div class="weapon"><svg viewBox="-6 -3 52 70" height="39" width="39" fill="currentColor"><path d="'+path+'"/></svg></div>';
}
function pairing(x){
 const find=(k,name)=>presetRows(k).filter(r=>G(k+':'+r.i,kindVal(k,r)).name===name);
 const name=G('gear:'+x.i,gearVal(x)).name;
 const m=window.MATCH.find(a=>a[0]===name);
 if(!m||find('gear',name).length!==1)return null;
 const bags=find('bag',m[2]),wheels=find('wheel',m[4]).filter(w=>w.i>=8);
 if(bags.length!==1||wheels.length!==1)return null;
 const bag=bags[0].i,wheel=wheels[0].i;
 return {bag,wheel,label:'道具 '+pad(bag+1)+' · 备用盘 '+pad(wheel-7)}
}
function tile(x){
 const key=view+':'+x.i,v=G(key,kindVal(view,x)),b=view==='bag',w=view==='wheel',g=view==='gear';
 const slot=presetNumber(view,x.i),lead=g?presetPart(x.parts[0],v.refs[0]):null;
 const n=g?8:v.items.filter(t=>b?t[0]>1:t!==-1).length;
 const ic=g?'Swords':b?'Backpack':'Aperture',c=g?'#bf813b':b?'#337deb':'#8266ca';
 let desc=g?lead.type+' · '+lead.name:w?x.mixed?'保留原始指令':v.items.filter(id=>id>0).slice(0,4).map(id=>items.get(id)?.name).join(' · '):'已用 '+n+' 格　·　剩余 '+(25-n)+' 格';
 return '<button data-a="edit:'+x.i+'" class="card tile '+(pending.has(key)?'changed':'')+'"><div class="between">'+(g?crest(lead.type):glyph(v.name?ic:'Plus',c))+'<span class="slot">'+(Object.hasOwn(v,'from')?'<span class="chip good">新建</span>　':'')+slot+'</span></div><h3 class="ell">'+(esc(v.name)||'未命名')+'</h3><div class="mini ell" style="display:block">'+esc(desc||'空预设')+'</div>'+(g?(pairing(x)?'<div class="bind">'+pairing(x).label+'</div>':'<div class="bind">个人预设</div>'):'<div class="dots">'+v.items.map(t=>'<i class="'+((b?t[0]>1:t!==-1)?'fill':'')+'"></i>').join('')+'</div>')+'</button>';
}
function showResults(){
 if(view==="forge")return forgeResults();
 rows=matches();const max=Math.ceil(rows.length/limit);page=Math.max(0,Math.min(max-1,page));
 $('#total').textContent='共 '+num(rows.length)+' 项'+(presetKinds.includes(view)?'　·　'+'空槽 '+openPresetSlots(view).length:'');
 const card=['gear','bag','wheel'].includes(view);
 $('#results').innerHTML=rows.length?'<div class="'+(card?'tiles':'card collection')+'">'+rows.slice(page*limit,(page+1)*limit).map(x=>card?tile(x):tableRow(x)).join('')+'</div>'+(max>1?'<div class="pager">'+btn('pg:-1','上一页','ChevronLeft','btn',page===0?'disabled':'')+'<span>'+ (page+1)+' / '+max+'</span>'+btn('pg:1','下一页','ChevronRight','btn',page>=max-1?'disabled':'')+'</div>':''):empty('没有匹配的内容','请更换关键词或清除筛选。','Search',btn('go:'+view,'清除筛选','RotateCcw'));
 if(max>1){
  const top=$('.tabs'),prev=top.querySelector('.pageTop');if(prev)prev.remove();
  top.insertAdjacentHTML('beforeend','<span class="pageTop">'+btn('pg:-1','','ChevronLeft','icon',page===0?'disabled':'')+ (page+1)+' / '+max+btn('pg:1','','ChevronRight','icon',page>=max-1?'disabled':'')+'</span>');
 }else $('.pageTop')?.remove();
}
function bulk(){
 const isGem=view==='gem',auto=view==='auto',look=view==='look';
 const eligible=rows.filter(x=>auto?x.enabled:look?!G('look:'+x.i,x.owned):isGem||x.bulk);
 if(!eligible.length){toast(look?'筛选范围内的外观已全部解锁。':'没有符合条件的项目。');return}
 draft={eligible};
 modal(auto?'批量设置自动调合':look?'解锁常规外观':'批量补齐'+group[view][0],
 '<p>将处理当前筛选下全部页面，共 '+eligible.length+' 项。'+(look?'仅解锁可核对的常规外观，保留 DLC、特典标志。':auto?'设置按角色共用。多种自动配方可能使用相同材料。':isGem?'箱内及已镶嵌合计不足时补齐，已超过目标的保留原数。':'按箱内数量补齐，保留高于目标的数量。特殊与受保护物品不参与批量操作。')+'</p>'+
 (look?'':auto?'<label>调合方式</label><select id="bulkval"><option value="on">全部开启</option><option value="off">全部关闭</option></select>':'<label for="bulkval">补至数量</label>'+input('bulkval','number',isGem?10:8888,'min="1" max="9999"'))+
 '<div class="summaryBox">前几项　'+eligible.slice(0,4).map(x=>auto?txt(items.get(x.result)):txt(x)).join('、')+'</div>',buttons('batch'));
}
function batch(){
 const n=Number($('#bulkval')?.value);
 if(['item','gem'].includes(view)&&!(Number.isInteger(n)&&n>=1&&n<=9999))throw Error('请输入 1 至 9999 的整数。');
 let total=0;
 for(const x of draft.eligible){
  if(view==='look'){stage('look:'+x.i,false,true,x.name+' · '+x.kind,'未解锁 → 已解锁',true)}
  else if(view==='auto'){const on=$('#bulkval').value==='on';if(G('auto:'+x.id,x.on)===on)continue;toggle(x,true)}
  else{const dest=n-(view==='gem'?x.worn:0);if(G(view+':'+x.id,x.q)>=dest)continue;changeVal(x,view,dest,true)}
  total++
 }
 dismiss();sync();showResults();toast(total?'已调整 '+total+' 项，请检查后保存':'都已达到目标，无需补充。')
}
function toggle(x,quiet=false){
 const on=!G('auto:'+x.id,x.on);stage('auto:'+x.id,x.on,on,items.get(x.result).name+' · '+x.need.map(n=>items.get(n)?.name).join('＋'),on?'自动调合　关 → 开':'自动调合　开 → 关',quiet)
}
function editPreset(i){
 const row=entry(view,i),key=view+':'+i;
 if(!row||db.presets.spare[view].includes(i)&&!pending.has(key))throw Error('请从新建按钮选择可用空槽。');
 const raw=kindVal(view,row),v=structuredClone(G(key,raw));
 draft={i,key,row,raw,v,sel:0};
 showEditor();
}
const arrows=['↑','↗','→','↘','↓','↙','←','↖'];
function showEditor(){
 const {i,v,row,sel}=draft,b=view==='bag',w=view==='wheel',g=view==='gear',mixed=w&&(row.mixed||v.items.includes(-2));
 let content='<div class="field"><div class="grow">'+input('label','text',v.name,'maxlength="'+(w?8:12)+'" placeholder="输入预设名称" '+(mixed?'disabled':''))+'</div><span class="chip">'+(w?i<8?'当前 F'+(i+1):'备用 '+pad(i-7):'编号 '+pad(i+1))+'</span></div>';
 if(g){
  const pair=pairing(row);
  if(pair)content+='<div class="paired"><small>精简方案推荐</small>'+btn('jump:bag:'+pair.bag,'道具 '+pad(pair.bag+1)+' · '+esc(db.bags[pair.bag].name),'Backpack','light')+btn('jump:wheel:'+pair.wheel,'备用 '+pad(pair.wheel-7)+' · '+esc(db.wheels[pair.wheel].name.split('·')[0]),'Aperture','light')+'</div>';
  content+='<p style="margin:14px 0 5px">点击装备名，可切换到「未持有 · 自动补齐」。缺少的装饰品会在保存前列出。</p>';
  content+=row.parts.map(renderPiece).map((p,j)=>'<div class="gearpiece"><button class="piece" data-a="pickGear:'+j+'"><div><small>'+p.kind+'　'+(p.category===1?esc(p.type):'')+'</small><b>'+txt(p)+(p.lost||p.bugLost?' · 缺失':'')+'</b></div>'+ico('ChevronsUpDown',14)+'</button><div class="sockets">'+v.parts[j].map((id,l)=>{
   const lv=p.holes[l],type=p.category===1||p.weaponFirst&&l===0?'武器':'防具';
   if(!lv||p.ref===-1||id!==-1&&gems.get(id)?.level>lv)return '<span class="stone ell">'+txt(gems.get(id),'—')+'</span>';
   const opts=db.gems.filter(x=>x.group===type&&x.level<=lv);
   return '<select title="'+type+'孔 '+lv+' 级" data-gem="'+j+','+l+'">'+opt(-1,'空孔 · '+lv,id)+opts.map(x=>opt(x.id,x.name,id)).join('')+'</select>';
  }).join('')+'</div></div>').join('');
 }else if(mixed){
  content+='<div class="summaryBox">这个轮盘包含交流或特殊指令。为保护原来的动作、贴图和定型文，保留整盘设置。</div>';
 }else{
  const val=v.items.map(z=>b?z[0]:z);
  const card=(j,ring=false)=>{
   const id=val[j],x=items.get(id);
   return '<button class="'+(ring?'ringbtn':'boxbtn')+(j===sel?' chosen':'')+'" data-a="slot:'+j+'"><small>'+(ring?arrows[j]:pad(j+1)+(b&&x?'　× '+v.items[j][1]:''))+'</small><span class="ell">'+(x?txt(x):'＋')+'</span></button>';
  };
  if(b)content+='<div class="editgrid">'+val.map((_,j)=>card(j)).join('')+'</div>';
  else {
   const ring=val.filter(n=>n!==-1).length===8&&val.slice(0,8).every(n=>n!==-1);
   if(ring)content+='<div class="dial">'+[7,0,1,6,-1,2,5,4,3].map(j=>j===-1?'<div class="center">'+ico('Aperture',26)+'<small>轮盘方向</small></div>':card(j,true)).join('')+'</div>';
   content+='<div class="editgrid" style="grid-template-columns:repeat(4,1fr)">'+val.map((_,j)=>ring&&j<8?'':card(j)).join('')+'</div>';
  }
  const list=db.items.filter(x=>b?x.bag:x.quick&&(x.ok||x.found||x.held||x.q||db.wheels.some(u=>u.items.includes(x.id))));
  const cur=items.get(val[sel]);
  if(w&&db.craft.length)content+='<div class="choosebar"><b>全部调合</b><select id="craftPick">'+opt(-1,'选择配方，每次调合至上限',val[sel])+db.recipes.filter(r=>db.craft.includes(r.id)).map(r=>opt(10000+r.id,items.get(r.result).name+'　｜　'+r.need.map(n=>items.get(n).name).join(' ＋ '),val[sel])).join('')+'</select></div>';
  if(w&&!db.craft.length)content+='<small>要添加「全部调合」指令，请先返回轮盘页完成校准。</small>';
  if(w&&cur?.recipe)list.unshift(cur);
  content+='<div class="choosebar"><b>第 '+(sel+1)+' 格</b><select id="chooseItem">'+opt(b?0:-1,'空位',val[sel])+list.map(x=>opt(x.id,x.name+(b?'　上限 '+x.cap:''),val[sel])).join('')+'</select>'+(b&&cur?input('count','number',v.items[sel][1],'min="1" max="'+cur.cap+'"'):'')+ib('remove','Eraser','清空此格')+'</div>';
  content+='<small>'+(b?'点选格子后换道具，选中已带道具时会交换两个位置。':'可替换、交换或清空快捷项。仅 8 个连续快捷项的轮盘按八方向展示。')+'</small>';
  if(w&&i>=8&&(row.name||Object.hasOwn(v,'from'))&&db.wheels.slice(0,8).some(x=>!isLocked('wheel',x.i)))content+='<div class="choosebar"><b>调到当前盘</b><select id="targetWheel">'+db.wheels.slice(0,8).filter(x=>!isLocked('wheel',x.i)).map(x=>opt(x.i,'F'+(x.i+1)+'　'+(G('wheel:'+x.i,whVal(x)).name||'空槽'),i>=11&&i<=17||i===19?6:1)).join('')+'</select>'+btn('activate','加入切换','ArrowRightLeft','light')+'</div>'
 }
 const oldY=$('.sc')?.scrollTop||0;
 modal(Object.hasOwn(v,'from')?'新建'+presetText[view]:group[view][0],content,presetFooter(mixed),true);$('.sc').scrollTop=oldY;
}
function setPick(id){
 const {v,sel}=draft,b=view==='bag',a=v.items,cur=a[sel],z=b?0:-1;
 const j=id===z?-1:a.findIndex(u=>(b?u[0]:u)===id);
 if(j>=0){a[sel]=a[j];a[j]=cur}
 else a[sel]=b?id?[id,items.get(id).cap]:[0,0]:id;
 showEditor();
}
function saveDraft(active=false){
 const d=draft,v=d.v;v.name=v.name.trim();
 checkPresetName(v.name,view);
 const created=Object.hasOwn(v,'from');
 if(created&&view==='gear'&&!usableGear(v))throw Error('请选齐两把不同的武器、五件防具和护石。');
 if(view==='bag'&&(!v.items.some(t=>t[0])||v.items.some(([id,n])=>id&&(!Number.isInteger(n)||n<1||n>items.get(id).cap))))throw Error('请检查道具及携带数量。');
 if(view==='wheel'&&!v.items.some(t=>t>0))throw Error('至少保留一个快捷项。');
 if(view==='wheel')v.items=[...v.items.filter(t=>t!==-1),...v.items.filter(t=>t===-1)];
 const slot=view==='wheel'?d.i>7?'备用 '+pad(d.i-7):'F'+(d.i+1):pad(d.i+1);
 let changes=[],a=d.raw;if(v.name!==a.name)changes.push((a.name||'新建')+' → '+v.name);
 if(view==='gear'){
  v.refs.forEach((id,j)=>{const p=d.row.parts[j];if(id!==p.ref)changes.push(p.kind+' '+p.name+' → '+renderPiece(p,j).name+(id>=0?' #'+(id+1):''))});
  v.parts.forEach((ar,j)=>ar.forEach((id,l)=>{if(id!==a.parts[j][l])changes.push(d.row.parts[j].kind+' '+fullName(gems.get(a.parts[j][l]))+' → '+fullName(gems.get(id)))}))
 }else{
  const readable=u=>view==='bag'?u[0]?fullName(items.get(u[0]))+'×'+u[1]:'空位':fullName(items.get(u));
  v.items.forEach((u,i)=>{if(JSON.stringify(u)!==JSON.stringify(a.items[i]))changes.push((i+1)+'格 '+readable(a.items[i])+' → '+readable(u))})
 }
 if(created)changes=[view==='gear'?displayParts(d.row,v).map(t=>t.name).join('、'):'已设置 '+v.items.filter(t=>view==='bag'?t[0]>0:t!==-1).length+' 格'];
 stage(d.key,d.raw,v,(created?'新建':'')+group[view][0]+' '+slot+' · '+v.name,changes.join('，'),true);
 if(active){
  const n=Number($('#targetWheel').value),row=db.wheels[n];
  stage('wheel:'+n,whVal(row),{...structuredClone(whVal(v)),...(!row.name?{from:v.from??d.row.origin??d.i}:{})},'当前轮盘 F'+(n+1),row.name+' → '+v.name+' · 整盘替换',true)
 }
 if(view==='gear')projectLayout();dismiss();sync();if(created)focusCreated(d.i);else showResults();toast(created?'新预设已加入更改，保存后写入。':'已更新预览，保存后写入。');
}
function review(){
 if(!pending.size){dismiss();return}
 let summary='',blocked=false;
 if([...pending.keys()].some(k=>/^(refill|gear|wheel|bag|layout):/.test(k))){
  try{
   const plan=Supply.plan(layoutBase,editList());summary=supplyList(plan);
   if(!plan.lines.length&&[...pending.keys()].every(k=>k.startsWith('refill:'))){
    blocked=true;summary+='<p>库存已满足需求，可以撤销补缺清单。</p>'
   }
  }
  catch(e){blocked=true;summary='<p class="supplyError">'+esc(e.message)+'</p>'}
 }
 modal('检查更改 · '+pending.size+' 项','<p>将为 '+esc(db.stats.name)+' （'+slotTitle(db.slot)+'）的本地角色存档创建完整备份，再写入下列修改。请确保游戏已退出，Steam 已结束同步。</p><div class="summaryBox" style="margin-bottom:10px">'+esc(db.source)+'</div>'+summary+
 [...pending.entries()].map(([key,p])=>'<div class="entry"><div class="grow"><b>'+esc(p.name)+'</b><small>'+esc(p.desc)+'</small>'+orderDetails(p)+recDetails(key,p.value)+'</div>'+(p.linked?'<small class="chip">随总数</small>':ib('removechange:'+key,'Undo2','撤销此项'))+'</div>').join(''),
 btn('discard','撤销全部','','red')+'<div class="grow"></div>'+(blocked?btn('dismiss','返回修改'):buttons('commit','备份并保存')),true);
}
function settings(){
 modal('设置与存档','<div class="between"><b>界面外观</b>'+btn('theme',document.documentElement.classList.contains('night')?'切换到浅色':'切换到深色','Moon')+'</div><label>本地存档目录</label>'+(db?directoryLine(db.source):locationHint())+'<div class="row wrap" style="margin-top:12px">'+btn('go:hunters','所有角色','Search','light')+btn('choose','选择存档目录','FolderOpen')+'</div>'+
 updateButton()+(versionInfo?.base!==versionInfo?.current?btn('updateBack','恢复随附版本 '+esc(versionInfo.base),'Undo2','link'):'')+'<label>支持范围</label><p>Steam 版《怪物猎人：荒野》三槽位存档。请在游戏退出后编辑。无法确认数据结构或进程状态时将暂停写入。</p><label>本地工具 · '+esc(versionInfo?.current)+'</label><p>非官方独立工具。所有存档数据在本机处理。按 Ctrl + S 检查修改，Ctrl + F 搜索。</p>',btn('dismiss','完成','','blue'));
}
async function route(a){
 const [key,z,q]=a.split(':'),i=+z;
 if(['close','max','min','quit'].includes(key)){api.window(key);return}
 if(key==='theme'){const n=document.documentElement.classList.toggle('night');localStorage.setItem('theme',n?'dark':'light');shell();if($('.sheet h2')?.textContent==='设置与存档')settings();return}
 if(key==='dismiss'){dismiss();return}
 if(key==='settings'){settings();return}
 if(key.startsWith('update'))return updateAction(key);
 if(key==='review'){review();return}
 if((key==='go'&&z==='hunters')||key==='rescan')return findHunters();
 if(key==='choose')return findHunters('manual');
 if(key==='openHunter'){checkPending();return load('openHunter',{id:i,slot:+q})}
 if(key==='copyPath'){await request('copyPath',z===undefined?null:i,'正在复制路径…');toast('已复制存档路径');return}
 if(key==='clearHunterQuery'){hunterQuery='';draw();$('#hunterQuery').focus();return}
 if(key==='refresh'||key==='forceload'){
  if(pending.size&&key!=='forceload'){modal('放弃待保存的更改？','<p>重新读取会丢弃当前 '+pending.size+' 项更改。</p>',buttons('forceload','重新读取'));return}
  return load('read')
 }
 if(!db)return;
 if(['bench','smith','makeEquip','tune','calibrate','faceundo','pickGear','wear','backGear'].includes(key))return workshopRoute(key,z,q);
 if(key.startsWith('sort'))return sortAction(key,i);
 if(key==='scanAll'||key==='scanHere')return scanSupply(key==='scanAll');
 if(key==='scanAdd')return stageScan(i);
 if(key==='newPreset'||key==='copyPreset')return newPreset(key==='copyPreset');
 if(key==='startPreset')return startPreset();
 if(/^h[A-Z]/.test(key))return hAction(key,z,q);
 if(['record','recordsTab','rReset','rApply'].includes(key))return recordAction(key,z,q);
 if(['names','resetActor','resetNames','stageNames'].includes(key))return nameAction(key,i);
 if(slotActions.includes(key))return slotAction(key,z,q);
 if(galleryActions.includes(key))return galleryAction(key,z);
 if(key==='go')return move(z);
 if(key==='quick'){move(z);if(z==='item'){filter='素材';draw()}return bulk()}
 if(key==='pg'){page+=i;showResults();$('#body').scrollTop=0;return}
 if(key==='tab'){filter=z;page=0;draw();return}
 if(key==='stat'){
  const x=i?db.stats.points:db.stats.money,n=i?'公会点数':'金钱',max=i?9999999:99999999;
  modal('编辑'+n,'<p>修改当前可用数量，累计记录保持不变。</p><label>数量　0 – '+num(max)+'</label>'+input('value','number',G('stat:'+i,x),'min="0" max="'+max+'"'),buttons('setStat:'+i));$('#value').select();return
 }
 if(key==='setStat'){
  const s=$('#value'),n=Number(s.value),old=i?db.stats.points:db.stats.money;
  if(!s.value||!s.checkValidity()||!Number.isInteger(n))throw Error('请输入范围内的整数。');
  stage('stat:'+i,old,n,i?'公会点数':'金钱',num(old)+' → '+num(n));dismiss();draw();return
 }
 if(key==='bulk')return bulk();if(key==='batch')return batch();
 if(key==='unlock'){const x=db.looks[i];stage('look:'+i,false,true,x.name+' · '+x.kind,'未解锁 → 已解锁');showResults();return}
 if(key==='toggle'){toggle(db.recipes.find(x=>x.id===i));showResults();return}
 if(key==='un'||key==='removechange'){if(z==='layout')undoOrder(presetKinds[+q]);else pending.delete(z+':'+q);if(presetKinds.includes(z))projectLayout();recLinks();hDependencies();sync();draw();if(key==='removechange')review();return}
 if(key==='add'){const x=(view==='item'?items:gems).get(i);changeVal(x,view,G(view+':'+i,x.q)+1);showResults();return}
 if(key==='jump'){
  if(JSON.stringify(draft.v)!==JSON.stringify(G(draft.key,draft.raw)))throw Error('请先将当前修改加入更改清单。');
  dismiss();move(z);editPreset(+q);return
 }
 if(key==='edit')return editPreset(i);
 if(key==='slot'){draft.sel=i;showEditor();return}
 if(key==='remove'){setPick(view==='bag'?0:-1);return}
 if(key==='stagepreset'||key==='activate')return saveDraft(key==='activate');
 if(key==='discard'){pending.clear();projectLayout();dismiss();sync();draw();return}
 if(key==='commit'){await load('save',Object.fromEntries(Array.from(pending,([k,s])=>[k,s.value])));return}
 if(key==='backnow'){
  db.backups=await request('backup',null,'正在创建完整备份…');draw();toast(pending.size?'已备份当前磁盘存档，不含待保存的更改':'完整备份已创建并校验。');return
 }
 if(key==='dest'||key==='source')return request('folder',key,'正在打开文件夹…');
 if(key==='revert'){
  if(pending.size)throw Error('请先保存或撤销当前更改。');
  const x=db.backups.find(t=>t.id===z);
  modal('还原 '+esc(x.name)+' 的角色存档？','<p>当前进度会先备份。确认后将同时还原三个角色槽，可能覆盖其他槽位的新进度。系统和相册保持原状。</p><div class="summaryBox">备份时间　'+date(x.time,true)+'<br>存档时间　'+date(x.sourceTime,true)+'</div>',buttons('restore:'+z,'备份并还原'));return
 }
 if(key==='restore')return load('restore',z)
}
document.addEventListener('click',ev=>{if(busy)return;const b=ev.target.closest('button[data-a]');if(b&&!b.disabled)route(b.dataset.a).catch(e=>toast(e.message))});
document.addEventListener('input',e=>{
 const el=e.target;hInput(el);recordInput(el);markNameInput(el);if(el.id==='findGear')pieceResults(el.value);
 if(el.dataset.face!==undefined)faceInput(el);
 if(el.id==='hunterQuery'){hunterQuery=el.value;$('#hunterResults').innerHTML=hunterResults();return}
 if(el.id==='query'){query=el.value;page=0;showResults()}
 if(el.dataset.qty&&el.value&&el.checkValidity()&&Number.isInteger(+el.value)){
  const x=(view==='item'?items:gems).get(+el.dataset.qty);
  changeVal(x,view,el.value);el.closest('.entry').classList.toggle('editing',pending.has(view+':'+x.id));
 }
 if(el.id==='label')draft.v.name=el.value;
 if(el.id==='count')draft.v.items[draft.sel][1]=Number(el.value)
});
document.addEventListener('change',e=>{
 const el=e.target;
 try{
  if(el.id==='gearSource')return pieceResults($('#findGear').value);
  if(el.id==='presetDest')return presetDefaultName();
  if(el.id==='sourceSlot'||el.id==='destSlot')return transferDialog(+$('#sourceSlot').value,+$('#destSlot').value,draft.external);
  if(el.dataset.smith)smithChoice(el);
  if(el.id==='craftPick')setPick(+el.value);
  if(el.dataset.face!==undefined&&(el.value===''||!el.checkValidity())){draw();throw Error('已恢复上一个有效值。')}
  if(el.id==='mode'){mode=el.value;page=0;showResults()}
  if(el.id==='kind'){filter=el.value;page=0;showResults()}
  if(el.id==='chooseItem')setPick(+el.value);
  if(el.dataset.gem){const [j,l]=el.dataset.gem.split(',').map(Number);draft.v.parts[j][l]=Number(el.value)}
  if(el.dataset.qty){
   const r=(view==='item'?items:gems).get(+el.dataset.qty);changeVal(r,view,el.value);
   const line=el.closest('.entry');line.classList.toggle('editing',pending.has(view+':'+r.id));
   setTimeout(()=>{if(!$('#layer').firstChild&&['item','gem'].includes(view)&&!document.activeElement?.dataset?.qty)showResults()},180)
  }
 }catch(err){toast(err.message);if(el.dataset.qty)showResults()}
});
window.addEventListener('keydown',ev=>{
 if(busy)return;
 if(ev.isComposing)return;
 if(ev.key==='Enter'&&ev.target.id==='presetName'){$('.sheet footer .blue')?.click();return}
 if(ev.key==='Enter'&&ev.target.classList?.contains('rNumber')){$('.sheet footer .blue')?.click();return}
 if(ev.key==='Enter'&&ev.target.classList?.contains('newName')){$('.sheet footer .blue')?.click();return}
 if(ev.key==='Enter'&&ev.target.id==='designCode'){$('[data-a="findCode"]').click();return}
 if(ev.key==='Escape'&&$('.sheet')){dismiss();return}
 if(ev.key==='Enter'&&['value','bulkval'].includes(ev.target.id)){$('.sheet footer .blue')?.click();return}
 if($('.sheet'))return;
 if(ev.ctrlKey&&ev.key.toLowerCase()==='s'){ev.preventDefault();if(document.activeElement?.dataset?.qty)document.activeElement.blur();review()}
 if(ev.ctrlKey&&ev.key.toLowerCase()==='f'){ev.preventDefault();($('#hunterQuery')||$('#hQuery')||$('#recordSearch')||$('#query'))?.focus()}
});
api.closing(()=>{if(!busy)modal('还有待保存的更改','<p>关闭后将放弃 '+pending.size+' 项修改，原存档保持不变。</p>',btn('dismiss','继续编辑','','')+btn('quit','放弃并退出','','red')+btn('review','检查更改','','blue'))});
document.documentElement.classList.toggle('night',localStorage.getItem('theme')==='dark');
api.progress(receiveUpdate);shell();startup();
window.addEventListener('focus',async()=>{if(db&&!busy)try{const r=await api.call('status');if(r.value&&r.value!==db.game){db.game=r.value;shell()}}catch{}});
