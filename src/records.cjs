'use strict';
const R=require('./record-rules.js'),D=require('./records.json'),L=require('./library.json');
const check=(ok,msg='狩猎记录不兼容，请重新读取存档。')=>{if(!ok)throw Error(msg)};
const count=(n,max)=>{check(R.range(n,max),'记录必须是范围内的整数。');return n};
const kinds={
 boss:['_Boss',100,20240409034212n],small:['_Zako',50,20240409034213n],
 animal:['_Animal',150,20240409034213n,'_AnimalCapturePerStage'],fish:['_AnimalFishing',100,20240409034214n,'_FishCapturePerStage']
};
function creatures(c,k){
 const er=c._EnemyReport,[field,length,version,stage]=kinds[k],rows=er[field],result=[];
 if(rows?.length!==length||er[field+'_ver']!==version)return [];
 const seen=new Set();
 for(const [i,r] of rows.entries()){
  const id=r.FixedId,info=D[k][id];
  if(!info||r.EnemyState!==2)continue;
  if(seen.has(id))return [];
  seen.add(id);
  const a=r.SlayingNum??0,b=r.CaptureNum??0;
  if(!R.range(a+b)||!R.range(a)||!R.range(b)||stage&&!b)continue;
  result.push({i,id,...info,a,b})
 }
 if(stage){
  const hp=c._HunterProfile,st=hp[stage];
  if(st?.length!==20||hp[stage+'_ver']!==20241007004708n||st.some(x=>!R.range(x.Num)||x.Num&&!D.maps[x.StageFixedId])||
     R.sum(st.map(x=>x.Num))!==R.sum(rows.map(x=>x.CaptureNum))||!st.some(r=>r.Num))return []
 }
 return result
}
function readQuest(hp){
 const q=hp._QuestClearCounter,cats=[],maps=[];
 if(hp._QuestClearCounter_ver!==20241007004708n||q?._ClearNumPerStage_ver!==20240515102622n||q._ClearNumPerCategory_ver!==20240516022841n||
 q._ClearNumPerStage.length!==20||q._ClearNumPerCategory.length!==20)return null;
 for(const r of q._ClearNumPerCategory){
  const id=r.CategoryFixedId,n=r.Num,main=r.MainWeaponUseNum,sub=r.SubWeaponUseNum;
  if(!id&&!n)continue;
  if(!D.cats[id]||!R.range(n)||cats.some(x=>x.id===id)||[main,sub].some(a=>a?.length!==16||a.some(v=>!R.range(v))||R.sum(a)>n||a[14]||a[15]))return null;
  cats.push({id,n,main:main.slice(0,14),sub:sub.slice(0,14)})
 }
 for(const r of q._ClearNumPerStage){
  const id=r.StageFixedId,n=r.Num,a=r.NumPerEnvironment;
  if(!id&&!n)continue;
  if(!D.maps[id]||!R.range(n)||maps.some(x=>x.id===id)||a?.length!==3||a.some(v=>!R.range(v))||R.sum(a)>n)return null;
  maps.push({id,n})
 }
 if(!cats.length||!maps.length||!R.range(R.total(cats))||R.total(cats)!==R.total(maps))return null;
 return {cats,maps}
}
function counters(hp){
 return hp.Counter?.length===40?Object.fromEntries(Object.keys(R.activities).filter(i=>R.range(hp.Counter[i])).map(i=>[i,hp.Counter[i]])):{}
}
function profile(d,unpack){
 const hp=d.c._HunterProfile;
 const extra=['TotalMoney','TotalPoint','LuckyTicket'].map(k=>{try{return unpack(d.bas[k])}catch{return null}});
 return {fixed:D.fixed,ranks:L.ranks,types:L.types,labels:{cats:D.cats,maps:D.maps},extra,quest:readQuest(hp),activity:counters(hp),
  ...Object.fromEntries(Object.keys(kinds).map(k=>[k,creatures(d.c,k)]))}
}
function putQuest(hp,v,io){
 const base=readQuest(hp),q=hp._QuestClearCounter;
 check(base&&v,'当前任务记录无法安全编辑。');
 for(const key of ['cats','maps']){
  const cat=key==='cats',rows=cat?q._ClearNumPerCategory:q._ClearNumPerStage;
  check(Array.isArray(v[key])&&v[key].length===base[key].length);
  for(const [i,old] of base[key].entries()){
   const next=v[key][i];check(next&&next.id===old.id);const n=count(next.n);
   const r=rows.find(z=>z[cat?'CategoryFixedId':'StageFixedId']===old.id);
   if(cat){
    for(const [part,field] of [['main','MainWeaponUseNum'],['sub','SubWeaponUseNum']]){
     const a=next[part];
     check(Array.isArray(a)&&a.length===14&&a.every(x=>R.range(x))&&R.sum(a)<=n,'各类主、副武器使用次数分别不能超过任务数。');
     a.forEach((x,j)=>{if(x!==r[field][j])io.array(r,field,j,x)})
    }
   }else if(old.n!==n){
    R.resize(r.NumPerEnvironment,old.n,n).forEach((x,j)=>io.array(r,'NumPerEnvironment',j,x))
   }
   io.scalar(r,'Num',n)
  }
 }
 check(count(R.total(v.cats))===R.total(v.maps),'任务分类合计与地图合计不一致。')
}
function apply(d,changes,io){
 const {c}=d,hp=c._HunterProfile,req=new Map(),dirty=new Set();
 const activity=counters(hp);
 for(const [code,v] of Object.entries(changes)){
  const [k,index]=code.split(':'),i=Number(index);
  if(k==='clock'){
   check(i===0&&io.loc.get(c)?.PlayTime?.t===8);
   io.scalar(c,'PlayTime',count(v,R.clockMax))
  }else if(k==='quest'){
   check(i===0);putQuest(hp,v,io);dirty.add(k)
  }else if(k==='activity'){
   check(Object.hasOwn(activity,i),'此项统计受保护。');
   io.array(hp,'Counter',i,count(v));dirty.add(code)
  }else if(Object.hasOwn(kinds,k)){
   if(!req.has(k))req.set(k,creatures(c,k));
   const entry=req.get(k).find(x=>x.i===i);
   check(entry&&v&&entry.id===v.id,'未登记该物种，或图鉴位置已变化。');
   const r=c._EnemyReport[kinds[k][0]][i];
   count(v.a);count(v.b);count(v.a+v.b);
   if(kinds[k][3])check(v.b>0,'已收录的物种至少保留一次捕获。');
   if(k==='boss'||k==='small')io.scalar(r,'SlayingNum',v.a);else check(v.a===0);
   if(k==='boss'&&entry.can||k==='fish'||k==='animal')io.scalar(r,'CaptureNum',v.b);
   else check(v.b===entry.b,'该怪物的捕获次数受保护。');
   dirty.add(k)
  }
 }
 for(const k of req.keys()){
  const [field,,,stage]=kinds[k],rows=c._EnemyReport[field];
  if(stage){
   const a=hp[stage],n=count(R.sum(rows.map(r=>r.CaptureNum)));
   R.split(n,a.map(x=>x.Num)).forEach((v,i)=>io.scalar(a[i],'Num',v))
  }
 }
 if(dirty.has('quest')||[1,2,4].some(i=>dirty.has('activity:'+i))){
  const n=R.sum(hp._QuestClearCounter._ClearNumPerStage.map(r=>r.Num));
  for(const i of [1,2,4])if(dirty.has('quest')||dirty.has('activity:'+i))check(hp.Counter[i]<=n,'同行、多人或救难次数不能超过任务总数，请检查其他统计。')
 }
 if(dirty.has('boss')||dirty.has('activity:0')){
  const n=count(R.sum(c._EnemyReport._Boss.map(r=>D.boss[r.FixedId]?r.SlayingNum+r.CaptureNum:0)));
  check(hp.Counter[0]<=n,'历战个体次数不能超过大型怪物狩猎总数，请检查其他统计。')
 }
}
module.exports={profile,apply};

