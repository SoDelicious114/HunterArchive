'use strict';
const {parse}=require('./fields.cjs'),{unpack,repack,compress}=require('./parts.cjs');
const L=require('./library.json'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const Arrange=require('./arrange.cjs'),Supply=require('./supply.js');
const Presets=require('./presets.cjs');
const Honor=require('./honor.cjs');
const Records=require('./records.cjs'),R=require('./record-rules.js');
const Naming=require('./name-rules.js');
const Forge=require('./forge.cjs'),Face=require('./portrait.cjs'),Craft=require('./craft.cjs');
function requireOk(ok,message='存档结构不兼容，已停止。'){if(!ok)throw Error(message)}
const int=(x,min,max)=>{requireOk(Number.isSafeInteger(x)&&x>=min&&x<=max,'数值超出范围或格式错误。');return x};
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const by=(ar,k='id')=>new Map(ar.map(v=>[v[k],v]));
const items=by(L.items),gems=by(L.gems),quick=by(L.items,'val'),recipes=by(L.recipes);
const bit=(f,i)=>{requireOk(Number.isInteger(i)&&i>=0&&i<f.b8190ec9);return !!(f['861ab707'][i>>>5]>>>(i&31)&1)};
const field=(e,x)=>x.group==='武器'?e._OuterWeaponFlagParam[x.key]:e[x.key];
const unpackN=b=>{requireOk(Buffer.isBuffer(b)&&b.length===16);const k=b.readBigUInt64LE(8),n=b.readBigUInt64LE(0);requireOk(k>0&&n%k===0n);return Number(n/k)};
function open(buf,account,slot=null){
 requireOk(Buffer.isBuffer(buf)&&buf.length<3200000&&buf.length>2000,'角色文件大小不在支持范围内。');
 const o=unpack(buf,account);requireOk(repack(o,o.packed).equals(buf),'原存档校验未通过。');
 const loc=new WeakMap();loc.packing=[];loc.cuts=new WeakMap();const root=parse(false,o.plain,loc),chars=root[0][1]._Data;
 requireOk(Array.isArray(chars)&&chars.length===3&&chars.every(x=>[0,1].includes(x.Active)),'角色数量或启用标志不符合本作存档。');
 if(slot===null)slot=chars.findIndex(x=>x.Active===1);
 requireOk(Number.isInteger(slot)&&chars[slot]?.Active===1,'请选择有角色的槽位。');
 const c=chars[slot],t=c._Item,e=c._Equip,bag=c._ItemMySet._Data,gear=e._EquipMySet,ws=[...t._ShortcutPallet._ShortcutData,...c._CustomShortcutMySet._Datas],bas=c._BasicData,auto=c._ItemRecipe._AutoCraftFlag;
 requireOk(e._EquipBox.length===2400&&t._BoxItem.length===900&&e._AccessoryBox.length===400&&gear.length===140&&bag.length===80&&ws.length===44&&ws.every(w=>w._Items.length===12)&&bag.every(b=>b._PouchItem.length===25));
 requireOk(bag[0]._PouchItem_ver===20240605000450n&&ws[0]._Items_ver===20230217083031n,'道具或轮盘版本不匹配。');
 const box=new Map(),acc=new Map(),mounted=new Map(),empty=[],free=[];
 for(const b of t._BoxItem){
  if(!b.ItemIdFixed&&!b.Num){empty.push(b);continue}
  if(b.ItemIdFixed<=1&&!b.Num)continue;
  requireOk(items.has(b.ItemIdFixed)&&b.Num>=0&&!box.has(b.ItemIdFixed),'发现未知道具或重复记录。');box.set(b.ItemIdFixed,b);
 }
 for(const b of e._AccessoryBox){
  if(b.ID===-1&&!b.Num){free.push(b);continue}
  requireOk(gems.has(b.ID)&&b.Num>=0&&!acc.has(b.ID),'发现未知装饰品或重复记录。');acc.set(b.ID,b);
 }
 for(const p of e._EquipBox)for(const id of p.EquipmentAccessoryIdArray){if(id===-1)continue;requireOk(gems.has(id));mounted.set(id,(mounted.get(id)||0)+1)}
 return {o,c,t,e,slot,chars,bag,ws,gear,loc,root,bas,auto,box,acc,mounted,empty,free,account};
}
function describe(s,i,e){
 const refs=s._MysetParam._EquipIndex.Index;
 return s._MysetEquipWork.slice(0,8).map((r,j)=>{
  const a=r.FreeVal0,b=r.FreeVal1,k=a+'-'+b,g=r.Category;
  const prop=g===1?L.weapons[k]:g===0?L.armor[k]:null;
  const name=g===2?L.charms[k]||'护石':prop?.name||'未登记';
  const kind=['主武器',...L.parts,'护石','副武器'][j];
  const holes=prop?.slots||[0,0,0];
  const key=Forge.get({Category_Gender:g===1?13:g===0?0:g===2?21:-1,FreeVal0:a,FreeVal1:b})?.key,actual=e?._EquipBox[refs[j]];
  const lost=!!e&&!r.IsNone&&g>=0&&(!actual||key===undefined||Forge.get(actual)?.key!==key||g===0&&actual.Category_Gender!==r.GenderType);
  const bug=e?._EquipBox[r.InsectEquipId],bugLost=!!e&&!r.IsNone&&g===1&&a===10&&r.InsectId>=0&&(bug?.Category_Gender!==37||bug.FreeVal0!==r.InsectId);
  return {key,lost,bugLost,insect:r.InsectId,name,kind,type:g===1?L.types[a]:kind,category:g,holes,...(g===2?Forge.sockets(r):{}),ref:refs[j],gems:[...r.EquipmentAccessoryIdArray],gender:r.GenderType};
 })
}
function profile(d){
 const {c,t,e,bag,gear,ws,bas,auto,box,acc,mounted}=d;
 const p=c._HunterProfile,boss=c._EnemyReport._Boss.filter(x=>require('./records.json').boss[x.FixedId]);
 const hrp=unpackN(bas.HunterPoint),rank=L.ranks.filter(n=>n<=hrp).length,now=e._EquipBox[e._EquipIndex.Index[0]];
 const stats={name:bas.CharName,cat:bas.OtomoName,bird:bas.SeikretName,pig:bas.PugeeName,play:c.PlayTime,hrp,rank,money:unpackN(bas.Money),points:unpackN(bas.Point),quests:p._QuestClearCounter._ClearNumPerStage.reduce((s,r)=>s+r.Num,0),kills:boss.reduce((s,r)=>s+r.SlayingNum,0),captures:boss.reduce((s,r)=>s+r.CaptureNum,0),medals:L.medals.filter(i=>bit(p._Medal,i)).length,weapon:now?L.weapons[now.FreeVal0+'-'+now.FreeVal1]?.name:'',weaponType:now?L.types[now.FreeVal0]:'',hunter:0};
 const pouch=new Map([...t._PouchShell,...t._PouchItem].filter(x=>x.Num>0).map(x=>[x.ItemIdFixed,x.Num]));
 const equipment=gear.map((s,i)=>s._MysetParam.IsEmpty?null:{i,name:s._MysetParam.MysetName,parts:describe(s,i,e)}).filter(Boolean);
 const cmds=Craft.read(ws,quick);
 const presets=Presets.profile(d);Object.assign(presets,Arrange.layout(d,cmds,presets.spare));
 return {stats,presets,honor:Honor.profile(c),records:Records.profile(d,unpackN),forge:Forge.profile(e),face:Face.profile(c),craft:[...cmds.map.byRecipe.keys()],
 items:L.items.map(x=>({...x,q:box.get(x.id)?.Num||0,held:pouch.get(x.id)||0,found:bit(t._ItemFoundFlag,x.id)})),
 gems:L.gems.map(x=>({...x,q:acc.get(x.id)?.Num||0,worn:mounted.get(x.id)||0})),
 looks:L.looks.map((x,i)=>({...x,i,owned:bit(field(e,x),x.id)})),
 recipes:L.recipes.map(x=>({...x,on:bit(auto,x.id)})),
 bags:bag.map((x,i)=>({i,name:x.Name,items:x._PouchItem.map(t=>[t.ItemIdFixed,t.Num])})),
 wheels:cmds.rows,
 gear:equipment
 };
}
function packChecked(input,d){
 const same=d.o.packed.length>>>14,last=d.o.parts.slice(0,-1).reduce((t,p)=>t+p.size,0);
 for(const [level,mem] of [[4,6],[4,3],[5,8],[4,7],[4,5],[5,9],[4,8],[5,6],[4,4],[4,2],[5,7],[5,2],[6,8],[3,2],[3,8],[7,9]]){
  const p=compress(input,level,mem);
  if((p.length>>>14)!==same||p.length-last<=64||p.length-last>d.o.parts.at(-1).size)continue;
  return repack(d.o,p)
 }
 return require('./envelope.cjs').resize(input,d);
}
function edit(buf,account,changes,slot=null){
 const d=open(buf,account,slot),{c,t,e,bag,gear,ws,bas,auto,box,acc,free,empty,root,loc,o}=d;
 requireOk(changes&&typeof changes==='object'&&!Array.isArray(changes)&&Object.keys(changes).length<=3600);
 const work=Buffer.from(o.plain),names=[],gearTouched=[];
 function scalar(obj,k,x){
  if(obj[k]===x)return;
  const f=loc.get(obj)?.[k];requireOk(f&&[1,4,5,6,7,8,10].includes(f.t));
  const size=work.readUInt32LE(f.start),at=f.end-size,sign=[1,5,7].includes(f.t);
  if(f.t===10){requireOk(k==='BonusByGrinding'&&size===8&&at%8===0&&obj[k]===work.readBigUInt64LE(at));work.writeBigUInt64LE(x,at);obj[k]=x;return}
  requireOk([1,2,4].includes(size)&&at===f.start+4&&(sign?work.readIntLE(at,size):work.readUIntLE(at,size))===obj[k]);
  if(sign)work.writeIntLE(x,at,size);else work.writeUIntLE(x,at,size);obj[k]=x;
 }
 function array(obj,k,i,v){
  const f=loc.get(obj)[k],a=obj[k],pos=f.start,len=work.readUInt32LE(pos+4);
  requireOk(f.t===0xffffffff&&[1,2,4].includes(len)&&f.end===pos+16+len*a.length&&work.readUInt32LE(pos+8)===a.length&&work.readUInt32LE(pos+12)===0&&i>=0&&i<a.length);
  const start=pos+16+i*len,sign=[1,5,7].includes(work.readUInt32LE(pos));
  requireOk((sign?work.readIntLE(start,len):work.readUIntLE(start,len))===a[i]);
  if(sign)work.writeIntLE(v,start,len);else work.writeUIntLE(v,start,len);a[i]=v;
 }
 function flip(f,n,on){
  if(bit(f,n)===on)return;
  const k='861ab707',j=n>>>5,val=f[k][j],mask=1<<(n&31);
  array(f,k,j,(on?val|mask:val&~mask)>>>0)
 }
 const renamed=new Map();
 function rename(z,key,x,end,limit,original=false){
  if(x===z[key])return;
  if(!original)requireOk(typeof x==='string'&&x.trim()===x&&x.length&&x.length<=limit&&!/[<>\u0000-\u001f\u007f]/.test(x),'名称不能为空或包含特殊符号，最多 '+limit+' 个字符。');
  const f=loc.get(z)[key];requireOk(f.t===15&&f.start%4===0&&f.end===f.start+4+2*work.readUInt32LE(f.start));
  if(!renamed.has(f.start))requireOk(work.toString('utf16le',f.start+4,f.end).replace(/\0+$/,'')===z[key]);
  if(end){const v=loc.get(z)[end];requireOk([9,10].includes(v.t)&&v.end%8===0&&v.start>f.end&&work.readUInt32LE(v.start)===8)}
  else requireOk(z===bas&&Naming.roles.some(r=>r.field===key));
  const nb=Buffer.alloc((4+x.length*2+3)&~3);nb.writeUInt32LE(x.length);nb.write(x,4,'utf16le');
  if(renamed.has(f.start))renamed.get(f.start).nb=nb;
  else{const field={start:f.start,old:(f.end+3)&~3,nb};names.push(field);renamed.set(f.start,field)}
  z[key]=x;
 }
 const io={work,loc,scalar,array,flip,rawName:(z,k,x,end)=>rename(z,k,x,end,0,true)},fields=Face.schema(c);
 const cmds=Craft.read(ws,quick),initial=Presets.vacancies(d);
 const needs=Object.keys(changes).some(k=>/^(layout|refill|gear|bag|wheel):/.test(k));
 const previous=needs?profile(d):null;
 const base=needs?Arrange.apply(d,changes,previous.presets,io):null;
 const plan=needs?Supply.plan(previous,changes):null;
 if(plan)changes=plan.changes;
 const spare=Presets.vacancies(d),protect=Forge.blocked(e);
 const priority=k=>k.startsWith('item:')?3:k.startsWith('forge:')?changes[k]?.insect===undefined?2:1:0;
 const ordered=Object.entries(changes).sort((a,b)=>priority(b[0])-priority(a[0]));
 requireOk(ordered.length>0,'没有要保存的内容。');
 for(const [code,value] of ordered){
  const r=/^(layout|refill|item|gem|look|auto|bag|wheel|gear|stat|forge|face|name|clock|quest|boss|small|animal|fish|activity|medal|word|joiner|plate|backdrop|pose|facial|pick|motto|scale|fishSize|mission):(0|[1-9][0-9]{0,4})$/.exec(code);requireOk(r,'不支持的修改类型。');
  const k=r[1],i=Number(r[2]);
  if(k==='layout'||k==='refill'){requireOk(i<3&&(k==='layout'||value===true));continue}
  if(Honor.actions.has(k))continue;
  if(['clock','quest','boss','small','animal','fish','activity'].includes(k))continue;
  if(k==='name'){
   const role=Naming.roles[i];requireOk(role,'未知的名称类型。');
   const error=Naming.problem(value);requireOk(!error,role.label+' · '+error);
   rename(bas,role.field,value,null,20);continue
  }
  if(k==='forge'){Forge.apply(e,i,value,io,protect);continue}
  if(k==='face'){Face.apply(fields,i,value,io);continue}
  if(k==='stat'){
   const key=['Money','Point','HunterPoint','TotalMoney','TotalPoint','LuckyTicket'][i];requireOk(key);int(value,0,[99999999,9999999,L.ranks.at(-1),...R.extra.map(x=>x[2])][i]);
   const f=loc.get(bas)[key],d2=Buffer.from(bas[key]);unpackN(d2);
   requireOk(f.t===16&&work.subarray(f.end-16,f.end).equals(d2));
   const amount=d2.readBigUInt64LE(8)*BigInt(value);requireOk(amount<=0xffffffffffffffffn);
   d2.writeBigUInt64LE(amount,0);d2.copy(work,f.end-16);bas[key]=d2;continue
  }
  if(k==='item'||k==='gem'){
   const item=k==='item',dict=item?box:acc;requireOk(item?items.get(i)?.ok:gems.has(i),'此项目受保护。');
   int(value,1,9999);let z=dict.get(i);
   if(!z){
    z=(item?empty:free).shift();requireOk(z,'箱子已满，无法新增项目。');
    scalar(z,item?'ItemIdFixed':'ID',i);dict.set(i,z);
   }
   scalar(z,'Num',value);if(item)flip(t._ItemFoundFlag,i,true);continue
  }
  if(k==='look'){const x=L.looks[i];requireOk(x&&value===true);flip(field(e,x),x.id,true);continue}
  if(k==='auto'){requireOk(recipes.get(i)?.enabled&&typeof value==='boolean','此配方不能自动调合。');flip(auto,i,value);continue}
  const source=['bag','gear','wheel'].includes(k)?Presets.origin(base,k,value,i,spare,initial):null;
  if(k==='bag'){
   const b=bag[i];requireOk(b&&Array.isArray(value.items)&&value.items.length===25&&value.items.some(x=>x[0]));
   if(!b.Name){
    requireOk(spare.bag.includes(i),'无名预设内仍有数据，已保护。');
    Presets.copyOrder(source||t,b,io)
   }
   rename(b,'Name',value.name,'_PouchItem_ver',12);const used=new Set();
   value.items.forEach(([id,n],j)=>{
    const row=b._PouchItem[j];if(!id){requireOk(id===0&&n===0)}
    else{
     const x=items.get(id);requireOk(x?.bag&&!used.has(id),'请检查道具种类或重复道具。');used.add(id);
     int(n,1,x.cap);
     const stock=(box.get(id)?.Num||0)+t._PouchItem.filter(a=>a.ItemIdFixed===id).reduce((a,b)=>a+b.Num,0);
     requireOk(n<=stock||row.ItemIdFixed===id&&row.Num===n,x.name+' 库存不足，请先补充。')
    }
    scalar(row,'ItemIdFixed',id);scalar(row,'Num',n);
   });continue
  }
  if(k==='wheel'){
   const u=ws[i];requireOk(u&&!cmds.rows[i].mixed&&value.name!==Craft.name,'保留交流及特殊指令轮盘。');
   requireOk(Array.isArray(value.items)&&value.items.length===12&&value.items.some(id=>id>0));
   if(!u.Name){
    requireOk(!source||!cmds.rows[value.from].mixed,'不能复制交流、特殊指令或调合校准盘。');
    requireOk(spare.wheel.includes(i),'该轮盘并非空槽。');
    const template=source?._Symbol||ws.find(z=>z._Symbol.IconCategory===2&&z._Symbol.IconType===48)?._Symbol;
    const sym=template&&template.IconCategory>=0?template:{IconCategory:2,IconType:48,IconColorTypeValue:0};
    for(const k of ['IconCategory','IconType','IconColorTypeValue'])scalar(u._Symbol,k,sym[k])
   }
   rename(u,'Name',value.name,'_Items_ver',8);
   value.items.forEach((id,j)=>{
    const z=u._Items[j],it=items.get(id);
    if(id>=10000){
     requireOk(Number.isInteger(id)&&cmds.map.byRecipe.has(id-10000),'请先登记调合校准盘。');
     scalar(z,'Type',cmds.map.type);scalar(z,'Value',cmds.map.byRecipe.get(id-10000));return
    }
    if(id!==-1)requireOk(it?.quick&&(it.val>=0)&&quick.get(it.val)?.id===id,'不支持该快捷项目。');
    scalar(z,'Type',id===-1?-1:0);scalar(z,'Value',id===-1?0:it.val);
   });continue
  }
  if(k==='gear'){
   const g=gear[i];requireOk(g);const refs=g._MysetParam._EquipIndex.Index;
   if(g._MysetParam.IsEmpty)Presets.seedGear(d,g,value,source,io);
   else if(value.refs!==undefined){
    requireOk(Array.isArray(value.refs)&&value.refs.length===8);
    value.refs.forEach((id,j)=>{if(id!==refs[j]&&!plan.relinks.has(code+':'+j))Forge.replace(e,g,j,id,io)});

   }
   for(let j=0;j<8;j++){
    const repair=plan.relinks.get(code+':'+j);if(!repair)continue;
    const id=value.refs[j],r=g._MysetEquipWork[j],src=(source||g)._MysetEquipWork[j];
    const equipment=e._EquipBox[id],t=equipment&&Forge.get(equipment);
    requireOk(Forge.fits(e,j,id)&&t.a===src.FreeVal0&&t.b===src.FreeVal1&&!src.IsNone,'原预设的装备型号无法核实。');
    if(source)src.BowgunCustomizeId.forEach((v,l)=>array(r,'BowgunCustomizeId',l,v));
    array(g._MysetParam._EquipIndex,'Index',j,id);
    if(repair.insect!==null){
     const bug=e._EquipBox[repair.insect];
     requireOk(bug?.Category_Gender===37&&(src.InsectId<0||bug.FreeVal0===src.InsectId));
     scalar(r,'InsectId',bug.FreeVal0);scalar(r,'InsectEquipId',repair.insect)
    }
   }
   requireOk(refs[0]!==refs[7]||refs[0]<0,'两把武器不能使用同一件实物。');
   const ps=describe(g,i);
   rename(g._MysetParam,'MysetName',value.name,'_EquipIndex_ver',12);
   requireOk(value.parts.length===8);
   value.parts.forEach((row,j)=>{
    const a=g._MysetEquipWork[j],q=ps[j];requireOk(row.length===3);
    row.forEach((id,l)=>{
     const prev=a.EquipmentAccessoryIdArray[l];if(prev===id)return;
     const cat=q.category===1||q.weaponFirst&&l===0?'武器':'防具';
     requireOk(q.ref>=0&&q.holes[l]>0&&(id===-1||gems.get(id)?.group===cat&&gems.get(id)?.level<=q.holes[l]),'孔位等级或装饰品类型不符。');
     array(a,'EquipmentAccessoryIdArray',l,id);
    })
   });gearTouched.push(g)
  }
 }
 Records.apply(d,changes,io);
 Honor.apply(c,changes,io);
 for(const s of gearTouched){
  const counts=new Map();
  s._MysetEquipWork.slice(0,8).forEach((u,j)=>{
   const worn=e._EquipBox[s._MysetParam._EquipIndex.Index[j]];
   if(!worn||u.IsNone||!Forge.fits(e,j,s._MysetParam._EquipIndex.Index[j])||worn.FreeVal0!==u.FreeVal0||worn.FreeVal1!==u.FreeVal1)return;
   for(const id of worn.EquipmentAccessoryIdArray)if(id>=0)counts.set(id,(counts.get(id)||0)+1);
   for(const id of u.EquipmentAccessoryIdArray)if(id>=0)counts.set(id,(counts.get(id)||0)-1);
  });
  for(const [id,delta] of counts)requireOk((acc.get(id)?.Num||0)+delta>=0,gems.get(id)?.name+' 库存不足，请补充后再保存。')
 }
 const pieces=[];let at=0,delta=0;
 // 可变长度 UTF-16 名称之后还有 8/16 字节对齐字段。按读取时记录的真实边界重建填充。
 for(const f of (names.length?[...loc.packing,...names]:[]).sort((a,b)=>a.start-b.start)){
  if(f.align&&delta%f.align===0)continue;
  requireOk(f.start>=at);
  const replace=f.align?Buffer.alloc((f.align-(f.start+delta)%f.align)%f.align):f.nb;
  pieces.push(work.subarray(at,f.start),replace);delta+=replace.length-(f.old-f.start);at=f.old;
 }
 const plain=Buffer.concat([...pieces,work.subarray(at)]);
 requireOk(!plain.equals(o.plain),'没有实际变化。');
 const candidate=packChecked(plain,d),test=open(candidate,account,d.slot);
 requireOk(test.o.plain.equals(plain),'重新读取未通过。');
 assert.deepEqual(test.root,root);return candidate;
}
module.exports={open,edit,profile,sha,unpackN,packChecked};

