'use strict';
const F=require('./forge.json'),L=require('./library.json');
function ok(b,msg='装备参数不符合当前物品的规则。'){if(!b)throw Error(msg)}
const index=new Map(F.out.map(t=>[[t.cat,t.a,t.b].join(),t]));
const get=r=>index.get([r.Category_Gender===1?0:r.Category_Gender,r.FreeVal0,r.FreeVal1].join());
const digits=v=>[Math.floor(v/1e6)%10,Math.floor(v/1e3)%10,v%10];
const allowedHoles=new Set(F.plans.map(x=>x.holes));
function sockets(r){
 const code=r.BowgunCustomizeId[3];
 if(!allowedHoles.has(code)||!F.out.some(x=>x.random&&x.a===r.FreeVal0))return {};
 return {holes:[1000,100,10].map(d=>Math.floor(code/d)%10),weaponFirst:code%10===1}
}
const lotName=v=>F.lot.find(x=>x.code===v)?.name;
function readArt(r){
 const a=r.BonusByCreating,b=r.BonusByGrinding;
 return {perf:r.FreeVal2,pair:digits(Math.floor(a/10)).reduce((x,y)=>10*x+y,0),create:digits(a),roll:[4n,3n,2n,1n,0n].map(n=>Number(b/(1000n**n)%1000n))};
}
function encode(t,v){
 const high=t.mode==='巨戟';
 ok(F.attrs.some(x=>x.id===v.perf&&(x.i>=20)===high),'属性不适用于当前武器。');
 ok(high?F.pairs.some(x=>x.code===v.pair):v.pair===0,'技能组合不在游戏表中。');
 ok(Array.isArray(v.create)&&v.create.length===3&&v.create.every(x=>[1,2,3].includes(x)));
 const list=high?[4,6,7,8,9,10,11,12,13,14,15,16,17]:[4,6,7,8];
 ok(Array.isArray(v.roll)&&v.roll.length===5&&v.roll.every(x=>list.includes(x)),'强化词条不适用于该武器。');
 const c=v.pair,[x,y,z]=v.create;
 return {FreeVal2:v.perf,BonusByCreating:Math.floor(c/100)*1e7+x*1e6+Math.floor(c/10)%10*1e4+y*1000+c%10*10+z,GrindingNum:5,BonusByGrinding:v.roll.reduce((a,b)=>a*1000n+BigInt(b),0n),FreeVal5:Number(high)}
}
function blank(r){
 return r.Category_Gender===141&&['FreeVal0','FreeVal1','FreeVal2','FreeVal3','FreeVal4','FreeVal5','GrindingNum','BonusByCreating'].every(k=>r[k]===0)&&r.BonusByGrinding===0n&&r.BowgunCustomizeId.every(n=>n===-1)&&r.EquipmentAccessoryIdArray.every(n=>n===-1);
}
function blocked(e){
 const set=new Set(e._EquipIndex.Index.slice(0,8));
 for(const s of e._EquipMySet){
  for(const i of s._MysetParam._EquipIndex.Index.slice(0,8))set.add(i);
  for(const p of s._MysetEquipWork)if(p.Category===1&&p.FreeVal0===10)set.add(p.InsectEquipId)
 }
 for(const s of e._EquipBox)if(s.Category_Gender===13&&s.FreeVal0===10)set.add(s.FreeVal3);
 return set
}
function profile(e){
 const busy=blocked(e),free=[],owned=[];
 e._EquipBox.forEach((r,i)=>{
  if(blank(r)&&!busy.has(i)){free.push(i);return}
  const t=get(r);if(!t)return;
  const refs=[];e._EquipMySet.forEach((s,j)=>{if(!s._MysetParam.IsEmpty&&s._MysetParam._EquipIndex.Index.slice(0,8).includes(i))refs.push(j+1)});
  const w={i,key:t.key,refs,stones:[...r.EquipmentAccessoryIdArray],worn:e._EquipIndex.Index.slice(0,8).includes(i),g:r.Category_Gender===1?1:0};
  if(t.mode){
   const v=readArt(r);
   try{const q=encode(t,v);if(Object.keys(q).every(k=>q[k]===r[k]))w.art=v}catch{}
  }
  if(t.random){w.skills=r.BowgunCustomizeId.slice(0,3).filter(Boolean).map(lotName).join(' · ');w.holes=r.BowgunCustomizeId[3];w.codes=r.BowgunCustomizeId.slice(0,3)}
  owned.push(w)
 });
 return {...F,free,owned,types:L.types,parts:L.parts};
}
function apply(e,i,v,io,protect){
 const {scalar,array,flip}=io,t=F.out[v.key],r=e._EquipBox[i];
 ok(r&&t&&Number.isInteger(v.key));
 let fields={};
 if(v.modify===true){
  ok(get(r)===t&&t.mode&&r.GrindingNum===5,'只可调整同一把已确认的机械或巨戟武器。');
  const q=encode(t,readArt(r));ok(Object.keys(q).every(k=>q[k]===r[k]));
  fields=encode(t,v.art)
 }else{
  ok(v.modify===false&&blank(r)&&!protect.has(i),'目标格不是可用空格，请重新读取。');
  fields={Category_Gender:t.cat,FreeVal0:t.a,FreeVal1:t.b};
  if(t.cat===0){
   ok(v.gender===0||v.gender===1&&t.both);
   ok(typeof v.max==='boolean');fields.Category_Gender=v.gender;fields.FreeVal2=v.max?t.xp:0;
   const flags=e[v.gender?'_ArmorFemaleFlagParam':'_ArmorMaleFlagParam']._ArmorCreatedParam;
   flip(flags[['_HelmBit','_BodyBit','_ArmBit','_WaistBit','_LegBit'][t.b]],t.a,true)
  }
  if(t.mode)Object.assign(fields,encode(t,v.art));
  if(t.cat===13&&t.a===10){
   ok(Number.isInteger(v.insect)&&e._EquipBox[v.insect]?.Category_Gender===37,'请先在装备箱中添加猎虫。');
   fields.FreeVal3=v.insect;
  }
  if(t.random){
   const plan=F.plans[v.plan],codes=v.codes;
   ok(Array.isArray(codes)&&codes.length===3);
   if(v.custom===true){
    ok(allowedHoles.has(v.holes)&&codes[0]>0&&(codes[1]!==0||codes[2]===0)&&codes.every(n=>n===0||F.lot.some(x=>x.code===n)),'自选技能、等级或孔位不在目录内。')
   }else{
   ok(Number.isInteger(v.plan)&&plan?.a===t.a);
   ok(plan.pt.every((pt,j)=>pt===0?codes[j]===0:F.lot.some(x=>x.pt===pt&&x.code===codes[j])),'技能点数与护石组合不匹配。');
   }
   const ids=codes.filter(Boolean).map(x=>x%1000);ok(new Set(ids).size===ids.length,'请为护石选择不同的技能。');
   [...codes,v.custom===true?v.holes:plan.holes].forEach((x,j)=>array(r,'BowgunCustomizeId',j,x));
  }
 }
 for(const [k,v] of Object.entries(fields))scalar(r,k,v);
}
function fits(e,j,i){
 const r=e._EquipBox[i],t=r&&get(r);
 return !!(Number.isInteger(i)&&t&&((j===0||j===7)?t.cat===13:j===6?t.cat===21:t.cat===0&&t.b===j-1))
}
function replace(e,s,j,i,io){
 ok(fits(e,j,i),'装备类别与预设位置不符。');
 const r=e._EquipBox[i],t=get(r);
 const a=s._MysetEquipWork[j],rod=t.cat===13&&t.a===10,bug=rod&&e._EquipBox[r.FreeVal3];
 ok(!rod||bug?.Category_Gender===37,'找不到这把操虫棍的猎虫。');
 const snap={FreeVal0:t.a,FreeVal1:t.b,Category:t.cat===13?1:t.cat===21?2:0,IsNone:0,GenderType:t.cat===0?r.Category_Gender:-1,InsectId:rod?bug.FreeVal0:0,InsectEquipId:rod?r.FreeVal3:t.cat===0&&r.FreeVal5===1?1:-1};
 for(const [k,v] of Object.entries(snap))io.scalar(a,k,v);
 for(const k of ['EquipmentAccessoryIdArray','BowgunCustomizeId'])r[k].forEach((n,l)=>io.array(a,k,l,n));
 io.array(s._MysetParam._EquipIndex,'Index',j,i)
}
module.exports={get,fits,sockets,profile,apply,blocked,replace};

