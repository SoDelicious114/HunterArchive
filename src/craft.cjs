'use strict';
const L=require('./library.json'),items=new Map(L.items.map(x=>[x.id,x]));
// 依三个在游戏中实录的「全部」槽交叉判断编号空间。信息不足时只读，不推测 Type。
const probes=[23,12,58],name='调合校准';
function detect(ws){
 const samples=ws.filter((w,i)=>i>=8&&w.Name===name);
 const empty={type:null,byRecipe:new Map(),byVal:new Map()};
 if(samples.length!==1)return empty;
 const w=samples[0],p=w._Items.slice(0,3),type=p[0].Type;
 if(!Number.isInteger(type)||type<1||type>8||p.some(a=>a.Type!==type)||w._Items.slice(3).some(a=>a.Type!==-1))return empty;
 const possible=new Map();
 for(const strategy of [r=>r.id-1,r=>r.id,r=>r.order,r=>items.get(r.result).val,r=>r.result]){
  for(const mask of [0,256,65536,0x40000000,0x80000000]){
   const val=r=>(strategy(r)|mask);
   if(!probes.every((id,i)=>p[i].Value===val(L.recipes.find(r=>r.id===id))))continue;
   const a=L.recipes.map(r=>[r.id,val(r)]);possible.set(JSON.stringify(a),a)
  }
 }
 if(possible.size!==1)return empty;
 const a=[...possible.values()][0],uniq=a.filter(([,v])=>a.filter(u=>u[1]===v).length===1);
 const byRecipe=new Map(uniq),byVal=new Map(uniq.map(([id,v])=>[v,id]));
 return {type,byRecipe,byVal}
}
function read(ws,quick){
 const map=detect(ws),rows=ws.map((w,i)=>{
  const items=w._Items.map(x=>x.Type===-1?-1:x.Type===0?quick.get(x.Value)?.id??-2:x.Type===map.type&&map.byVal.has(x.Value)?10000+map.byVal.get(x.Value):-2);
  return {i,name:w.Name,icon:w._Symbol.IconType,mixed:items.includes(-2)||w.Name===name,items}
 });
 return {rows,map}
}
module.exports={read,name};

