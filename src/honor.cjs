'use strict';
const H=require('./honor.json'),names=require('./records.json');
const categories=['medal','word','joiner','plate','backdrop','pose','facial'];
const styles=['plate','backdrop','pose','facial'];
const actions=new Set([...categories,'pick','motto','scale','fishSize','mission']);
const fields={medal:'_Medal',word:'_Title',joiner:'_Title',plate:'_NamePlate',backdrop:'_Background',pose:'_Pose',facial:'_FacialExpression'};
const lookup=Object.fromEntries(categories.map(k=>[k,new Map(H[k].map(r=>[r.id,r]))]));
const ensure=(v,s='此记录不支持修改，请重新读取当前角色。')=>{if(!v)throw Error(s)};
const bits=(x,n)=>x&&Array.isArray(x['861ab707'])&&x.b8190ec9===n&&x['861ab707'].length===Math.ceil(n/32);
const get=(x,i)=>Number.isInteger(i)&&i>=0&&i<x.b8190ec9&&!!(x['861ab707'][i>>>5]>>>(i%32)&1);
const refs=hp=>[[hp._ProfileTop,'CurrentNamePlate'],[hp,'CurrentBackground'],[hp,'CurrentPose'],[hp,'CurrentFacialExpression']];
const status=(c,i)=>{
 const m=c._Mission,on=get(m._QuestActiveFlag,i),seen=get(m._QuestCheckFlag,i),done=get(m._QuestClearFlag,i);
 const ok=get(m._MissionClearFlag,i)===done&&get(m._ObjectiveClearFlag,i*20)===done&&Array.from({length:19},(_,j)=>i*20+j+1).every(n=>!get(m._ObjectiveClearFlag,n));
 return {on,done,seen,ok}
};
function valid(c){
 const p=c._HunterProfile,m=c._Mission;
 return !!(p?._ProfileTop&&p._ProfileTop_ver===20241028234319n&&p._ProfileTop._SetWidget_ver===20240409034208n&&p._ProfileTop._SetWidget?.length===72&&
  [['_Medal',120],['_MedalChecked',120],['_NamePlate',120],['_Background',90],['_Pose',50],['_FacialExpression',50],['_Title',1600]].every(([k,n])=>bits(p[k],n))&&
  ['_QuestActiveFlag','_QuestClearFlag','_QuestCheckFlag','_MissionClearFlag'].every(k=>bits(m?.[k],1000))&&bits(m._ObjectiveClearFlag,20000))
}
function widgets(hp){
 return hp._ProfileTop._SetWidget.flatMap((x,i)=>x.TypeFixed===130606672&&x.IntParams?.length===8?[{i,slot:x.Index,values:x.IntParams.slice(0,3)}]:[])
}
function progress(c){
 if(!valid(c))return [];
 return H.journal.map(x=>({...x,done:x.ids.every(i=>get(c._Mission._MissionClearFlag,i)),part:x.ids.filter(i=>get(c._Mission._MissionClearFlag,i)).length}))
}
function sizes(c,k){
 const fish=k==='fishSize',er=c._EnemyReport,field=fish?'_AnimalFishing':'_Boss',rows=er[field];
 if(rows.length!==100||er[field+'_ver']!==(fish?20240409034214n:20240409034212n))return [];
 const out=[],seen=new Set();
 for(const [i,row] of rows.entries()){
  const id=row.FixedId,s=H[k][id];if(!s)continue;
  if(seen.has(id))return [];
  seen.add(id);
  const name=names[fish?'fish':'boss'][id].name;
  const a=fish?row.MaxSize:row.MixSize,b=fish?row.MaxWeight:row.MaxSize;
  const locked=!!s.fixed||row.EnemyState!==2||(fish?row.CaptureNum<1||a<=0||b<=0:row.SlayingNum+row.CaptureNum<1||a<=0||a>b);
  out.push({i,id,name,a,b,locked,...s})
 }
 return out
}
function profile(c){
 if(!valid(c))return null;
 const hp=c._HunterProfile;
 const out={styles,current:refs(hp).map(([o,k])=>o[k]),widgets:widgets(hp),scale:sizes(c,'scale'),fishSize:sizes(c,'fishSize'),journal:progress(c),free:H.free.map(x=>({...x,...status(c,x.id)}))};
 for(const k of categories)out[k]=H[k].map(r=>({...r,has:get(hp[fields[k]],r.id)}));
 return out
}
function apply(c,changes,io){
 const edits=Object.entries(changes).map(([key,v])=>[key.split(':')[0],+key.split(':')[1],v]).filter(([k])=>actions.has(k));
 if(!edits.length)return;
 ensure(valid(c));const hp=c._HunterProfile,views={};
 // 先验证并开放所需项目，再解析组件引用，清单的插入顺序不影响结果。
 for(const [k,i,v] of edits)if(categories.includes(k)){
  const row=lookup[k].get(i);
  ensure(row&&!row.lock&&v===true,'编号不存在，或属于受保护的 DLC、特典。');
  io.flip(hp[fields[k]],i,true);
  if(k==='medal')io.flip(hp._MedalChecked,i,true)
 }
 if(changes['medal:1'])ensure(H.medal.every(x=>get(hp._Medal,x.id)),'请先补齐其他 49 枚勋章。');
 const usable=(k,id)=>Number.isInteger(id)&&lookup[k].has(id)&&get(hp[fields[k]],id);
 for(const [k,i,v] of edits){
  if(k==='pick'){
   const group=styles[i];ensure(group&&usable(group,v),'请先解锁该档案样式。');
   const [obj,key]=refs(hp)[i];ensure(io.loc.get(obj)?.[key]?.t===4);
   io.scalar(obj,key,v)
  }else if(k==='motto'){
   const w=widgets(hp).find(x=>x.i===i);
   ensure(w&&Array.isArray(v)&&v.length===3&&['word','joiner','word'].every((g,j)=>usable(g,v[j])),'称号词、连接词未解锁或组件不匹配。');
   v.forEach((n,j)=>io.array(hp._ProfileTop._SetWidget[i],'IntParams',j,n))
  }else if(k==='scale'||k==='fishSize'){
   const x=(views[k]??=sizes(c,k)).find(t=>t.i===i);
   ensure(x&&!x.locked&&x.id===v?.id&&Number.isInteger(v.a)&&Number.isInteger(v.b),'未登记、固定尺寸或数据无效。');
   const {a,b}=v;
   if(k==='scale'){
    const range=n=>n>=x.low&&n<=x.high||n===x.special;
    ensure((a===x.a||range(a))&&(b===x.b||range(b))&&a<=b,'尺寸超出该物种范围或最小值大于最大值。');
    const row=c._EnemyReport._Boss[i];ensure(row.CaptureNum+row.SlayingNum>0,'调整尺寸时需保留狩猎记录。');
    io.scalar(row,'MixSize',a);io.scalar(row,'MaxSize',b)
   }else{
    ensure((a===x.a||a>=x.low&&a<=x.high)&&b>=1&&b<=2147483647,'鱼类尺寸或重量超出范围。');
    const row=c._EnemyReport._AnimalFishing[i];io.scalar(row,'MaxSize',a);io.scalar(row,'MaxWeight',b)
   }
  }else if(k==='mission'){
   const x=H.free.find(x=>x.id===i),s=status(c,i);
   ensure(x&&!x.lock&&s.ok&&s.seen&&s.on&&typeof v==='boolean','涉及其他进度、尚未开放或标记不一致的任务不可更改。');
   io.flip(c._Mission._QuestClearFlag,i,v);io.flip(c._Mission._MissionClearFlag,i,v);io.flip(c._Mission._ObjectiveClearFlag,i*20,v)
  }
 }
}
module.exports={profile,apply,progress,actions};
