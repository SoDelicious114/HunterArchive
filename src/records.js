'use strict';
const RR=RecordRules,recordTabs={boss:'大型怪物',small:'小型怪物',animal:'环境生物',fish:'鱼类',weapon:'武器使用',activity:'其他统计'};
const recordQuest=()=>G('quest:0',db.records.quest);
const rawHunt=x=>({id:x.id,a:x.a,b:x.b});
const activeHunt=(k,x)=>G(k+':'+x.i,rawHunt(x));
function linkedBase(i){
 const p=pending.get('activity:'+i);
 return (p?.linked?p.before:p)?.value??db.records.activity[i]
}
// 这些分项依附于任务或狩猎上限。撤销来源时一并恢复用户此前填写的值。
function recLinks(){
 if(!db?.records)return;
 const s=recordStats();
 for(const i of [0,1,2,4]){
  const key='activity:'+i,p=pending.get(key),prev=p?.linked?p.before:p;
  const cap=i===0?s.kills+s.captures:s.quests,raw=db.records.activity[i];
  const editing=i===0?[...pending.keys()].some(k=>k.startsWith('boss:')):pending.has('quest:0');
  if((editing||prev)&&(prev?.value??raw)>cap){
   pending.set(key,{linked:true,before:prev,value:cap,name:RR.activities[i][0],desc:num(raw)+' → '+num(cap)+' 次，随'+(i===0?'狩猎':'任务')+'总数调整'})
  }else if(p?.linked){
   if(prev)pending.set(key,prev);else pending.delete(key)
  }
 }
}
const recordChange=k=>/^(clock|quest|boss|small|animal|fish|activity):|^stat:[2-5]$/.test(k);
const runTime=v=>[Math.floor(v/3600),pad(Math.floor(v/60)%60),pad(v%60)].join(':');
const rankTag=p=>RR.rankLabel(p,db.records.ranks);
const recordLabel=(key,id)=>db.records.labels[key][id];
const eqRecord=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function recordStats(){
 const s={...db.stats},q=recordQuest();
 s.hrp=G('stat:2',s.hrp);s.rank=rankTag(s.hrp);s.play=G('clock:0',s.play);
 if(q)s.quests=RR.total(q.cats);
 for(const r of db.records.boss){
  const v=activeHunt('boss',r);s.kills+=v.a-r.a;s.captures+=v.b-r.b
 }
 return s
}
const rNumber=(id,value,max=RR.max,min=0,attrs='')=>input(id,'number',value,'class="rNumber" min="'+min+'" max="'+max+'" step="1" autocomplete="off" '+attrs);
const rField=(label,id,val,max,min)=>'<label for="'+id+'">'+label+'</label>'+rNumber(id,val,max,min);
const rHint=s=>'<div class="rHint">'+ico('Info',16)+'<span>'+s+'</span></div>';
function recordPage(){
 const s=recordStats(),tab=mode||'boss';
 const cards=[
  ['rank','猎人等级','Crown','#bb8027','HR '+s.rank,num(s.hrp)+' 猎人点数'],
  ['time','游戏时长','Clock3','#457dda',runTime(s.play),'当前角色 · 时分秒'],
  ['quest','完成任务','ScrollText','#148873',num(s.quests),'任务类型与地图'],
  ['all','大型怪物狩猎','PawPrint','#9b5bca',num(s.kills+s.captures),'讨伐 '+num(s.kills)+'　捕获 '+num(s.captures)]
 ];
 const head='<div class="recTop">'+cards.map(([a,title,icon,tone,value,more])=>btn('record:'+a,'<div class="between"><div class="row">'+glyph(icon,tone,18)+title+'</div>'+ico('Pencil',14)+'</div><b>'+value+'</b><small>'+more+'</small>','','card recCard')).join('')+'</div>'+
 '<div class="tabs recTabs">'+Object.entries(recordTabs).map(([k,t])=>btn('recordsTab:'+k,t,'',k===tab?'sel':'')).join('')+(db.honor?btn('hTab:'+(tab==='fish'?'fishSize':'scale'),tab==='fish'?'鱼类纪录':'大小金冠','Crown','link'):'')+'</div>';
 if(tab==='activity')return head+activityList();
 if(tab==='weapon')return head+weaponList();
 return head+'<div class="tool recSearch"><div class="find">'+ico('Search',17)+input('recordSearch','search',query,'placeholder="搜索'+recordTabs[tab]+'名称"')+'</div><small id="recCount"></small></div><div id="recList"></div>'
}
function recList(){
 if(!$('#recList'))return;
 const k=mode||'boss',boss=k==='boss',small=k==='small',list=db.records[k],
 rows=list.map(r=>({...r,...activeHunt(k,r)})).sort((a,b)=>b.a+b.b-a.a-a.b||a.i-b.i);
 const all=RR.sum(rows.map(x=>x.a+x.b)),peak=rows[0]?.a+rows[0]?.b||1;
 const visible=rows.filter(r=>r.name.includes(query.trim()));
 $('#recCount').textContent=visible.length+' / '+rows.length+' 种　·　共'+(boss?'狩猎':small?'讨伐':'捕获')+' '+num(all)+' 次';
 const desc=boss?'狩猎次数等于讨伐加捕获。锁定的种类无法捕获。':small?'仅列出已登记的小型怪物。':'仅列出有捕获记录的物种。地图合计按原比例调整，尺寸和重量保持不变。';
 $('#recList').innerHTML=(!rows.length?empty('暂无可编辑的记录','尚未登记或当前版本的数据不可用。'):!visible.length?empty('没有找到匹配项','请换个名称试试。','Search'):
 '<div class="card recTable '+(boss?'':'solo')+'"><div class="rLine rHead"><span>'+recordTabs[k]+'</span><span>'+(boss?'狩猎合计':small?'讨伐次数':'捕获次数')+'</span>'+(boss?'<span>讨伐</span><span>捕获</span>':'')+'<span></span></div>'+
 visible.map(r=>{
  const key=k+':'+r.i,n=r.a+r.b,edit=pending.has(key);
  const ext=rows.filter(x=>x.name===r.name).length>1?' · '+pad(r.i+1):'';
  return btn('record:'+key,'<span class="rSpecies">'+esc(r.name+ext)+(edit?'<i></i>':'')+'</span><span class="rBar"><i><i style="width:'+n*100/peak+'%"></i></i><b>'+num(n)+'</b></span>'+
  (boss?'<span>'+num(r.a)+'</span><span>'+(r.can?num(r.b):'<small title="无法捕获">'+ico('Lock',14)+'</small>')+'</span>':'')+ico('Pencil',15),'','rLine '+(edit?'rEdit':''),'title="编辑'+esc(r.name)+'的记录"')
 }).join('')+'</div>')+rHint(desc)
}
function activityList(){
 const tile=(k,i,label,icon,v,color,more='')=>btn('record:'+k+':'+i,glyph(icon,color)+'<span class="grow">'+label+(more?'<small>'+more+'</small>':'')+'</span><b>'+num(v)+'</b>'+ico('Pencil',14),'','rMetric '+(pending.has(k+':'+i)?'rEdit':''));
 return '<div class="card rMetrics">'+RR.extra.map(([label,icon],j)=>db.records.extra[j]==null?'':tile('stat',j+3,label,icon,G('stat:'+(j+3),db.records.extra[j]),'#b37e2b')).join('')+
 Object.entries(db.records.activity).map(([i,v])=>tile('activity',i,...RR.activities[i],G('activity:'+i,v),+i<=4?'#557bdb':'#198e84')).join('')+'</div>'+rHint('这里是猎人档案里的独立统计。累计获得量与当前余额可以分别设置，钓鱼次数与鱼类图鉴的捕获量分别记录。')
}
function weaponList(){
 const q=recordQuest();
 if(!q)return empty('没有可编辑的任务记录');
 const sums=k=>db.records.types.map((_,i)=>RR.sum(q.cats.map(x=>x[k][i])));
 const a=sums('main'),b=sums('sub');
 return '<div class="card recTable"><div class="rWeaponHead"><div><h2>武器使用次数</h2><small>主武器 '+num(RR.sum(a))+' 次　·　副武器 '+num(RR.sum(b))+' 次</small></div>'+btn('record:weapon','按任务类型编辑','Pencil','blue')+'</div>'+
 '<div class="rLine rHead"><span>武器种类</span><span>合计</span><span>主武器</span><span>副武器</span><span></span></div>'+
 db.records.types.map((t,i)=>btn('record:weapon:'+i,'<span>'+t+'</span><b>'+num(a[i]+b[i])+'</b><span>'+num(a[i])+'</span><span>'+num(b[i])+'</span>'+ico('Pencil',14),'','rLine')).join('')+'</div>'+rHint('主、副武器独立计数，同一种武器可在两栏出现。手动清零过的记录可以保留。')
}
function recordModal(title,body,opts={}){
 modal(title,'<div class="recordForm">'+body+'<div id="rError" role="status"></div></div>',btn('rReset',draft.k==='weapon'?'恢复本类武器':draft.k==='quest'?'恢复任务和武器':'恢复原值','Undo2','link')+'<div class="grow"></div>'+buttons('rApply'),opts.wide);
 recUpdate();const el=$('#layer .rNumber:not(:disabled)');el?.focus();el?.select()
}
function editRecord(k,j,reset=false){
 const i=+j,r=db.records,s=reset?db.stats:recordStats(),value=(key,v)=>reset?v:G(key,v);
 draft={k,j,i};
 if(k==='rank'){
  return recordModal('猎人等级','<div class="row rFields"><div>'+rField('目标 HR','rRank',RR.rank(s.hrp,r.ranks),999,1)+'</div><div>'+rField('猎人点数','rPoint',s.hrp,r.ranks.at(-1))+'</div></div><div id="rPreview" class="summaryBox"></div>'+rHint('按游戏点数表换算。低等级可能共用同一门槛，实际等级还受剧情限制。不会推进主线或解锁任务。'))
 }
 if(k==='time'){
  const t=runTime(s.play).split(':');
  return recordModal('游戏时长','<div class="row rFields">'+['小时','分钟','秒'].map((label,i)=>'<div>'+rField(label,'rTime'+i,t[i],i?59:Math.floor(RR.clockMax/3600))+'</div>').join('')+'</div><div id="rPreview" class="summaryBox"></div>'+rHint('仅修改这个角色的存档时长。Steam 游戏时间和首次游玩日期保持不变。'))
 }
 if(k==='stat'||k==='activity'){
  const stat=k==='stat',[label,,limit]=(stat?RR.extra[i-3]:RR.activities[i]),n=stat?r.extra[i-3]:r.activity[i];
  const active=recordStats(),cap=stat?limit:i===0?active.kills+active.captures:[1,2,4].includes(i)?active.quests:RR.max;
  return recordModal(label,rField('数量　0 – '+num(cap),'rSingle',value(k+':'+i,n),cap)+rHint(stat?i===5?'只修改角色持有的激运票数量。':'累计获得量与当前可用余额分开保存。':i===0?'上限为大型怪物狩猎总数。':[1,2,4].includes(i)?'上限为已完成的任务总数。':'只改本地统计，勋章和在线记录保持原样。'))
 }
 if(k==='quest'||k==='weapon'){
  if(!r.quest)throw Error('当前没有结构匹配的任务记录。');
  draft.base=value('quest:0',r.quest);
  const q=draft.base;
  if(k==='weapon'){
   const prev=reset?0:(mode==='weapon'?weaponCategory:0);
   draft.which=q.cats[prev]?prev:0;
   return weaponModal()
  }
  const block=(axis,title)=>'<section><div class="between"><b>'+title+'</b><small id="sum'+axis+'"></small></div>'+q[axis].map((x,h)=>'<label class="rPair"><span>'+esc(recordLabel(axis,x.id))+'</span>'+rNumber(axis+h,x.n,RR.max,0,'data-axis="'+axis+'"')+'</label>').join('')+'</section>';
  return recordModal('任务完成次数','<div class="rQuestTop"><b>完成总数</b>'+rNumber('rTotal',RR.total(q.cats))+'<label><input type="checkbox" id="manualSplit"> 两栏分别调整</label></div><div class="rQuest">'+block('cats','任务类型')+block('maps','任务地图')+'</div><div id="rImpact"></div>'+rHint('改总数时优先保留主线和村庄次数，其余按原比例分配。改单栏会自动配平另一栏。主副武器和环境统计按比例调整，已清零项保留。'),{wide:true})
 }
 if(k==='all'||k==='boss'){
  const bulk=k==='all',x=bulk?null:r.boss.find(x=>x.i===i);
  const base=bulk?r.boss:r.boss.filter(y=>y===x);
  if(!base.length)throw Error('当前没有可调整的大型怪物。');
  if(bulk&&(RR.sum(base.map(x=>x.a))!==db.stats.kills||RR.sum(base.map(x=>x.b))!==db.stats.captures))throw Error('有未登记的狩猎记录，请按怪物逐项编辑。');
  draft.rows=base.map(row=>({...row,...value('boss:'+row.i,rawHunt(row))}));
  const a=RR.sum(draft.rows.map(t=>t.a)),b=RR.sum(draft.rows.map(t=>t.b)),fixed=!bulk&&!x.can;
  return recordModal(bulk?'大型怪物狩猎总数':x.name,'<div class="row rFields"><div>'+rField('狩猎合计','rHunt',a+b)+'</div><div>'+rField('讨伐','rSlay',a)+'</div><div><label for="rCatch">'+(fixed?'不可捕获':'捕获')+'</label>'+rNumber('rCatch',b,RR.max,0,fixed?'disabled':'')+'</div></div>'+(fixed?'':'<label class="rHold"><input type="checkbox" id="holdHunt"> 固定狩猎合计</label>')+'<div id="rImpact"></div>'+rHint((fixed?'这种怪物只能讨伐。':'填写合计后自动固定，改捕获或讨伐会补齐另一项。取消勾选可分别填写。')+(bulk?'两项按各自原有比例分配，仅改下方列出的记录。':'怪物尺寸与图鉴解锁状态保持不变。'))+(bulk?'<div id="rPreview" class="rBreakdown"></div>':''),{wide:bulk})
 }
 const x=r[k].find(x=>x.i===i),v=value(k+':'+i,rawHunt(x));
 return recordModal(x.name,rField(k==='small'?'讨伐次数':'捕获次数','rSingle',v.a+v.b,RR.max,k==='small'?0:1)+rHint(k==='small'?'只修改已登记的讨伐次数。':'已收录的物种保留至少一次捕获。对应的地图总数会按原比例调整。'))
}
let weaponCategory=0;
function weaponModal(){
 const rows=draft.base.cats,row=rows[draft.which];
 const indices=db.records.types.map((_,i)=>i);
 if(Number.isInteger(draft.i))indices.unshift(...indices.splice(draft.i,1));
 recordModal('武器使用次数','<div class="rQuestTop"><select id="rWeaponGroup">'+rows.map((x,i)=>opt(i,recordLabel('cats',x.id),draft.which)).join('')+'</select><b>'+num(row.n)+' 次任务</b><span id="rWeaponSum"></span></div>'+
 '<div class="rWGrid">'+[0,7].map(start=>'<div><div class="rUse"><small>种类</small><small>主武器</small><small>副武器</small></div>'+indices.slice(start,start+7).map(i=>'<div class="rUse"><b>'+db.records.types[i]+'</b>'+['main','sub'].map(k=>rNumber(k+i,row[k][i],row.n,0,'aria-label="'+db.records.types[i]+(k==='main'?'主武器':'副武器')+'"')).join('')+'</div>').join('')+'</div>').join('')+'</div>'+rHint('两栏各自合计不能超过本类任务次数。切换分类会保留当前草稿，点「加入更改」一起提交。'),{wide:true})
}
function readR(id){
 const el=$('#'+id);
 if(!el||!el.value||!el.validity.valid||!Number.isSafeInteger(+el.value))throw Error('请输入 '+(el?.min||0)+' 到 '+num(el?.max||RR.max)+' 之间的整数。');
 return +el.value
}
function recImpact(n,indices){
 const affected=indices.filter(i=>linkedBase(i)>n);
 $('#rImpact').innerHTML=affected.length?'<div class="rWarn">同步下调至 '+num(n)+' 次　'+affected.map(i=>RR.activities[i][0]).join('、')+'</div>':''
}
function recQuestUpdate(el){
 const base=draft.base,axis=el?.dataset.axis;
 if(el?.id==='rTotal'||el?.id==='manualSplit')draft.manualAxis=null;
 if(axis&&draft.manualAxis&&axis!==draft.manualAxis)$('#manualSplit').checked=true;
 if(axis)draft.manualAxis=axis;
 const manual=$('#manualSplit').checked;
 const readAxis=k=>base[k].map((x,i)=>readR(k+i));
 const showAxis=(k,a)=>a.forEach((x,i)=>$('#'+k+i).value=x.n);
 $('#rTotal').disabled=manual;
 if(el?.id==='rTotal'){
  const next=RR.quests(base,null,readR('rTotal'),db.records.fixed);
  for(const k of ['cats','maps'])showAxis(k,next[k])
 }else if(!manual&&(axis||el?.id==='manualSplit')){
  const k=axis||'cats',other=k==='cats'?'maps':'cats',ns=readAxis(k);
  const next=RR.quests(base,k,ns,db.records.fixed);
  $('#rTotal').value=RR.sum(ns);showAxis(other,next[other])
 }
 const cats=readAxis('cats'),maps=readAxis('maps'),n=RR.sum(cats),m=RR.sum(maps);
 $('#sumcats').textContent=num(n)+' 次';$('#summaps').textContent=num(m)+' 次';
 if(manual)$('#rTotal').value=n;
 if(!RR.range(n)||n!==m||readR('rTotal')!==n)throw Error('两栏合计必须一致，且不能超过 9,999,999 次。');
 draft.next={cats:base.cats.map((r,i)=>({id:r.id,n:cats[i],main:RR.resize(r.main,r.n,cats[i]),sub:RR.resize(r.sub,r.n,cats[i])})),maps:base.maps.map((r,i)=>({id:r.id,n:maps[i]}))};
 recImpact(n,[1,2,4])
}
function recBossUpdate(el){
 const rows=draft.rows;
 if(el?.id==='rHunt'){
  const target=readR('rHunt'),caps=Math.min(target,draft.preferredCaps??RR.sum(rows.map(x=>x.b)));
  if($('#holdHunt'))$('#holdHunt').checked=true;
  $('#rCatch').value=caps;$('#rSlay').value=target-caps
 }else if(el){
  if($('#holdHunt')?.checked){
   const target=readR('rHunt'),other=readR(el.id);
   if(other>target)throw Error('分项超过了狩猎合计。请提高合计或取消固定。');
   $(el.id==='rSlay'?'#rCatch':'#rSlay').value=target-other
  }else $('#rHunt').value=readR('rSlay')+readR('rCatch');
  draft.preferredCaps=readR('rCatch')
 }
 const a=readR('rSlay'),b=readR('rCatch'),t=readR('rHunt');
 if(a+b!==t)throw Error('狩猎合计与分项不一致。');
 const stat=recordStats(),bulk=draft.k==='all',nextTotal=bulk?t:stat.kills+stat.captures+t-activeHunt('boss',rows[0]).a-activeHunt('boss',rows[0]).b;
 if(!RR.range(nextTotal))throw Error('狩猎总数超过上限。');
 recImpact(nextTotal,[0]);
 const slays=bulk?RR.split(a,rows.map(r=>r.a)):[a];
 const caps=bulk?RR.split(b,rows.map(r=>r.can?r.b:0)):[b];
 draft.next=rows.map((x,i)=>({id:x.id,a:slays[i],b:caps[i]}));
 const conflict=rows.find((x,i)=>pending.has('scale:'+x.i)&&draft.next[i].a+draft.next[i].b===0);
 if(conflict)throw Error('请先撤销「'+conflict.name+'」的尺寸修改，或保留至少一次狩猎。');
 if(bulk){
  const preview=rows.map((x,i)=>{
   const v=draft.next[i];
   if(v.a===x.a&&v.b===x.b)return '';
   return '<div><b>'+esc(x.name)+'</b><span>讨伐 '+num(x.a)+' → '+num(v.a)+'</span><span>'+(x.can?'捕获 '+num(x.b)+' → '+num(v.b):'不可捕获')+'</span></div>'
  }).join('');
  $('#rPreview').innerHTML=preview||'<small>修改上方数字后，可在这里核对每种怪物的变化。</small>'
 }
}
function recUpdate(el){
 if(!$('#rError'))return;
 const r=db.records,{k,i}=draft;
 $('#rError').textContent='';$('.sheet footer .blue').disabled=true;
 try{
  if(k==='quest')recQuestUpdate(el);
  else if(k==='weapon'){
   const row=draft.base.cats[draft.which],next=structuredClone(draft.base),s=[];
   for(const part of ['main','sub']){
    const a=row[part].map((_,j)=>readR(part+j));
    next.cats[draft.which][part]=a;s.push(RR.sum(a))
   }
   $('#rWeaponSum').textContent='主 '+num(s[0])+'　副 '+num(s[1]);
   if(s.some(x=>x>row.n))throw Error('本类主武器或副武器合计超过了 '+num(row.n)+' 次。');
   draft.next=next
  }else if(k==='rank'){
   if(el?.id==='rRank'){
    const n=readR('rRank');
    $('#rPoint').value=n===RR.rank(draft.originalPoint,r.ranks)?draft.originalPoint:r.ranks[n-1]
   }
   const p=readR('rPoint'),level=RR.rank(p,r.ranks);
   if(el?.id==='rPoint')$('#rRank').value=level;
   readR('rRank');draft.originalPoint??=p;draft.next=p;
   $('#rPreview').textContent='点数对应 HR '+rankTag(p)+(level===999?'　已达到最高等级':'　·　距下一级还差 '+num(r.ranks[level]-p)+' 点')
  }else if(k==='time'){
   const n=readR('rTime0')*3600+readR('rTime1')*60+readR('rTime2');
   if(!RR.range(n,RR.clockMax))throw Error('总秒数超出存档范围。');
   draft.next=n;$('#rPreview').textContent='角色时长　'+runTime(n)+'　·　共 '+num(n)+' 秒'
  }else if(k==='boss'||k==='all')recBossUpdate(el);
  else draft.next=readR('rSingle');
  $('.sheet footer .blue').disabled=false;return true
 }catch(e){$('#rError').textContent=e.message;return false}
}
function stageRec(){
 if(!recUpdate())return;
 const {k,i,next:v,rows}=draft,r=db.records;
 const put=(key,x,y,name,desc)=>stage(key,x,y,name,desc||num(x)+' → '+num(y),true);
 const act=(j,n)=>put('activity:'+j,r.activity[j],n,RR.activities[j][0]);
 if(k==='rank')put('stat:2',db.stats.hrp,v,'猎人等级','HR '+rankTag(db.stats.hrp)+' → HR '+rankTag(v)+'　·　'+num(v)+' 点');
 else if(k==='time')put('clock:0',db.stats.play,v,'游戏时长',runTime(db.stats.play)+' → '+runTime(v));
 else if(k==='activity')act(i,v);
 else if(k==='stat')put('stat:'+i,r.extra[i-3],v,RR.extra[i-3][0]);
 else if(k==='quest'||k==='weapon'){
  const counts=['cats','maps'].map(axis=>v[axis].filter((x,j)=>!eqRecord(x,r.quest[axis][j])).length);
  put('quest:0',r.quest,v,'任务与武器统计',num(RR.total(r.quest.cats))+' → '+num(RR.total(v.cats))+' 次　·　'+counts[0]+' 类任务、'+counts[1]+' 张地图')
 }else if(k==='all'||k==='boss'){
  rows.forEach((x,j)=>{
   const z=r.boss.find(t=>t.i===x.i),n=v[j];
   put('boss:'+z.i,rawHunt(z),n,z.name,'讨伐 '+num(z.a)+' → '+num(n.a)+(z.can?'　捕获 '+num(z.b)+' → '+num(n.b):''))
  })
 }else{
  const x=r[k].find(t=>t.i===i),small=k==='small';
  put(k+':'+i,rawHunt(x),{id:x.id,a:small?v:0,b:small?0:v},x.name+' · '+(small?'讨伐':'捕获'),num(x.a+x.b)+' → '+num(v))
 }
 recLinks();
 dismiss();sync();draw();toast(pending.size?'已更新预览，保存后写入当前角色。':'已恢复原值。')
}
function recordAction(key,z,q){
 if(key==='record')return editRecord(z,q);
 if(key==='recordsTab'){mode=z;query='';draw();$('#body').scrollTop=0;return}
 if(key==='rReset'&&draft.k==='weapon'){
  const j=draft.which,x=db.records.quest.cats[j];
  const next=structuredClone(draft.base),n=next.cats[j].n;
  next.cats[j]={id:x.id,n,main:RR.resize(x.main,x.n,n),sub:RR.resize(x.sub,x.n,n)};
  draft.base=next;return weaponModal()
 }
 if(key==='rReset')return editRecord(draft.k,draft.j,true);
 if(key==='rApply')return stageRec()
}
function recordInput(el){
 if(el.id==='recordSearch'){query=el.value;recList();return}
 if(el.id==='rWeaponGroup'){
  if(!recUpdate()){el.value=draft.which;return}
  draft.base=draft.next;draft.which=weaponCategory=Number(el.value);weaponModal();return
 }
 if(el.matches('.rNumber,#manualSplit'))recUpdate(el);
 if(el.id==='holdHunt')recUpdate(el.checked?null:$('#rCatch'))
}



function recDetails(key,v){
 if(key!=='quest:0')return '';
 const details=[];
 for(const axis of ['cats','maps'])v[axis].forEach((x,i)=>{
  const old=db.records.quest[axis][i],name=esc(recordLabel(axis,x.id));
  const part=(label,b,a)=>{if(a!==b)details.push('<div><span>'+name+'　'+label+'</span><span>'+num(b)+' → '+num(a)+'</span></div>')};
  part('完成',old.n,x.n);
  if(axis==='cats')for(const k of ['main','sub'])x[k].forEach((a,j)=>part((k==='main'?'主':'副')+' · '+db.records.types[j],old[k][j],a))
 });
 return '<details class="rDetails"><summary>查看 '+details.length+' 项变化</summary>'+details.join('')+'</details>'
}

