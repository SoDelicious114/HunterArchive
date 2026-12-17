'use strict';
const RecordRules=(()=>{
 const max=9999999,clockMax=0xffffffff;
 const sum=a=>a.reduce((s,n)=>s+n,0),total=a=>sum(a.map(r=>r.n));
 const range=(v,cap=max)=>Number.isSafeInteger(v)&&v>=0&&v<=cap;
 const activities={
  0:['历战个体狩猎','ShieldHalf'],1:['响应救难信号完成任务','Radar'],2:['多人任务完成','Swords'],4:['随从同行完成任务','Cat'],
  6:['钓鱼','Fish'],7:['烤肉','Flame'],8:['篝火料理','CookingPot'],9:['骑乘怪物','Feather'],10:['奇袭攻击','EyeOff'],
  11:['集中弱点攻击','Target'],12:['帐篷自定义','TentTree'],13:['观测金冠','Crown']
 };
 const extra=[['累计获得金钱','Coins',999999999],['累计获得公会点数','Compass',999999999],['激运票','Ticket',5]];
 // 最大余数分配。新总数始终精确，原先为零的分项不因舍入而新增。
 function split(n,a){
  const all=sum(a);
  if(!range(n)||a.some(v=>!range(v))||!Number.isSafeInteger(all*n))throw Error('统计值超出范围。');
  if(!all){if(n)throw Error('没有可分配的历史记录，请先编辑具体项目。');return a.slice()}
  const out=a.map(x=>Math.floor(x*n/all));
  const order=a.map((v,i)=>[i,v*n%all]).sort((a,b)=>b[1]-a[1]);
  for(let i=0,left=n-sum(out);i<left;i++)out[order[i][0]]++;
  return out
 }
 function resize(a,old,n){
  if(n===old)return a.slice();
  return split(old?Math.round(sum(a)*n/old):0,a)
 }
 function allocate(rows,n,fixed=[]){
  const kept=rows.map(x=>fixed.includes(x.id)?x.n:0);
  const movable=rows.map((x,i)=>x.n-kept[i]);
  if(n<=sum(kept))return split(n,kept);
  if(!sum(movable))throw Error('没有可按比例调整的记录，请勾选「两栏分别调整」并手动填写。');
  return split(n-sum(kept),movable).map((x,i)=>x+kept[i])
 }
 function quests(base,axis,values,fixed={}){
  const next={};
  for(const key of ['cats','maps']){
   const rows=base[key],ns=axis===key?values:allocate(rows,axis?sum(values):values,fixed[key]);
   if(!range(sum(ns)))throw Error('任务合计请控制在 9,999,999 次内。');
   next[key]=rows.map((x,i)=>key==='cats'?{id:x.id,n:ns[i],main:resize(x.main,x.n,ns[i]),sub:resize(x.sub,x.n,ns[i])}:{id:x.id,n:ns[i]})
  }
  return next
 }
 function rank(points,ranks){
  const end=ranks.findIndex(v=>v>points);return end<0?ranks.length:end
 }
 function rankLabel(p,ranks){
  const n=rank(p,ranks),first=ranks.indexOf(ranks[n-1])+1;
  return first===n?String(n):first+'–'+n
 }
 return {max,clockMax,activities,extra,sum,total,range,split,resize,quests,rank,rankLabel}
})();
if(typeof module!=='undefined')module.exports=RecordRules;

