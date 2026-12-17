'use strict';
// 预览和写入都从未整理的读档快照计算，自动补充随待保存清单一起重算。
const Supply=(()=>{
 const kinds=['gear','bag','wheel'];
 const compatible=(t,j)=>!!t&&(j===0||j===7?t.cat===13:j===6?t.cat===21:t.cat===0&&t.b===j-1);
 const keyFor=id=>-2-id;
 function plan(db,input){
  const changes={...input},relinks=new Map(),lines=[],skipped=new Set(),need=new Map(),stones=new Map();
  const F=db.forge,owned=new Map(F.owned.map(x=>[x.i,x])),stock=new Map(db.items.map(x=>[x.id,x])),gems=new Map(db.gems.map(x=>[x.id,x]));
  const max=(m,id,n)=>m.set(id,Math.max(n,m.get(id)||0));
  const targets=F.free.filter(i=>!Object.hasOwn(input,'forge:'+i));
  for(const [code,v] of Object.entries(input)){
   if(!/^forge:\d+$/.test(code)||v?.modify!==false)continue;
   const i=Number(code.slice(6));
   if(F.free.includes(i)&&F.out[v.key])owned.set(i,{i,key:v.key,g:v.gender||0,stones:[-1,-1,-1],manual:true})
  }
  const add=(t,gender=0,insect)=>{
   const i=targets.shift();
   if(i===undefined)throw Error('装备箱空格不足，无法自动补齐。');
   const v={key:t.key,modify:false};
   if(t.cat===0)Object.assign(v,{max:false,gender});
   if(t.cat===13&&t.a===10)v.insect=insect;
   if(t.mode)v.art=t.mode==='巨戟'?{perf:410,pair:301,create:[1,1,1],roll:[11,17,16,16,13]}:{perf:-404001600,pair:0,create:[1,1,1],roll:[7,8,4,4,4]};
   changes['forge:'+i]=v;
   owned.set(i,{key:t.key,i,g:gender,stones:[-1,-1,-1]});
   lines.push('装备箱 #'+(i+1)+'　新增 '+t.name+(t.mode?'（加工屋默认词条）':''));
   return i
  };
  const insectFor=bugId=>{
   const bugs=F.out.filter(x=>x.cat===37);
   const bug=bugId>=0?bugs.find(x=>x.a===bugId):null;
   if(bugId>=0&&!bug)throw Error('无法识别原猎虫，请重新选择操虫棍。');
   return [...owned.values()].find(w=>bug?w.key===bug.key:F.out[w.key].cat===37)?.i??add(bug||bugs[0])
  };
  const resolve=(t,j,refs,gender=0,bugId,manual=false)=>{
   if(!compatible(t,j)||t.random||gender===1&&!t.both)throw Error('该装备无法自动生成，请从加工屋选用合适的装备。');
   const other=j===0||j===7?refs[7-j]:-1;
   const match=[...owned.values()].find(w=>w.key===t.key&&w.i!==other&&(w.g===gender||manual&&w.manual));
   if(match){
    if(match.manual)lines.push(t.name+'　使用本次加工的装备 #'+(match.i+1));
    return match.i
   }
   return add(t,gender,t.cat===13&&t.a===10?insectFor(bugId):undefined)
  };
  function gear(row,value,key){
   const refs=[...(value?.refs??row.parts.map(x=>x.ref))],parts=value?.parts??row.parts.map(x=>x.gems);
   const counts=new Map();let fixed=false;
   for(let j=0;j<8;j++){
    const p=row?.parts[j],id=refs[j];
    if(Number.isInteger(id)&&id<=-2){
     refs[j]=resolve(F.out[keyFor(id)],j,refs,0,undefined,true);fixed=true
    }else if(p&&p.ref===id&&(p.lost||p.bugLost)){
     const t=F.out[p.key];
     if(!t||p.lost&&(t.random||t.mode||!compatible(t,j)||t.cat===0&&p.gender===1&&!t.both)){
      skipped.add((row.name||'配装')+' · '+p.kind+'无法还原原始参数，请手动选用');continue
     }
     if(p.lost)refs[j]=resolve(t,j,refs,t.cat===0&&p.gender===1?1:0,p.insect);
     const insect=t.cat===13&&t.a===10?insectFor(p.insect):null;
     relinks.set(key+':'+j,{insect,old:p.ref});
     fixed=true;lines.push(row.name+' · '+p.kind+' 重新关联 '+t.name+' #'+(refs[j]+1))
    }
    const w=owned.get(refs[j]);
    for(const n of parts[j])if(n>=0)counts.set(n,(counts.get(n)||0)+1);
    for(const n of w?.stones||[])if(n>=0)counts.set(n,(counts.get(n)||0)-1)
   }
   if(fixed)changes[key]={...(value||{name:row.name,parts}),refs};
   for(const [id,n] of counts)if(n>0)max(stones,id,n)
  }
  const gearById=new Map(db.gear.map(x=>[x.i,x]));
  function demand(id,n){
   const x=stock.get(id);if(!x)return;
   if(!x.ok||x.inf){
    if(!x.inf&&!x.held&&!x.q)skipped.add(x.name+'（保护物品）');
    return
   }
   max(need,id,n??x.cap)
  }
  for(const [n,k] of kinds.entries()){
   const before=db.presets.order[k],order=input['layout:'+n]?.order||before;
   const scan=input['refill:'+n]===true;
   order.forEach((src,i)=>{
    const key=k+':'+i,value=input[key];
    if(!value&&(!scan&&src===before[i]||src<0))return;
    if(db.presets.locks[k].includes(i))return;
    if(k==='gear')return gear(gearById.get(src<0?value?.from:src),value,key);
    const a=value?.items??(k==='bag'?db.bags:db.wheels)[src].items;
    if(k==='bag'){for(const [id,q] of a)if(id)demand(id,q)}
    else for(const id of a){
     if(id>=10000){
      const recipe=db.recipes.find(r=>r.id===id-10000);
      if(recipe&&db.craft.includes(recipe.id))for(const id of recipe.need)demand(id)
     }else if(id>0)demand(id)
    }
   })
  }
  for(const [kind,dict,map] of [['item',stock,need],['gem',gems,stones]])for(const [id,n] of map){
   const x=dict.get(id);if(!x)continue;
   const code=kind+':'+id,amount=n-(x.held||0),have=changes[code]??x.q;
   if(have>=amount)continue;
   if(Object.hasOwn(input,code))throw Error(x.name+' 的手动数量低于预设需求，请撤销手动修改或设为至少 '+amount+'。');
   changes[code]=amount;lines.push(x.name+'　箱内 '+have+' → '+amount+'（补 '+(amount-have)+'）')
  }
  return {changes,relinks,lines:[...new Set(lines)],skipped:[...skipped]}
 }
 return {plan,keyFor,compatible}
})();
if(typeof module!=='undefined')module.exports=Supply;

