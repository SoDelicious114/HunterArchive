'use strict';
const P=require('./presets.cjs');
const kinds=['gear','bag','wheel'];
function requireValid(v,msg='整理内容与原预设不一致，请重新读取。'){if(!v)throw Error(msg)}
function layout(d,cmds,spare){
 const order={},locks={};
 for(const [k,rows] of Object.entries({gear:d.gear,bag:d.bag,wheel:d.ws})){
  order[k]=rows.map((s,i)=>spare[k].includes(i)?-1:i);
  locks[k]=rows.flatMap((s,i)=>order[k][i]===-1?[]:
    (k==='gear'?s._MysetParam.IsEmpty||!s._MysetParam.MysetName.trim():!s.Name.trim()||k==='wheel'&&cmds.rows[i].mixed)?[i]:[])
 }
 return {order,locks}
}
function validate(k,a,meta){
 const before=meta.order[k],locked=meta.locks[k],o=a?.order;
 requireValid(Array.isArray(o)&&o.length===before.length&&Array.isArray(a.removed));
 const used=new Set();
 for(let i=0;i<o.length;i++){
  const j=o[i];
  requireValid(!locked.includes(i)||j===i,'交流、校准和未识别的预设位置已锁定。');
  if(j===-1)continue;
  requireValid(Number.isInteger(j)&&j>=0&&before[j]===j&&!used.has(j));
  used.add(j)
 }
 const removed=before.filter(i=>i>=0&&!used.has(i));
 requireValid(removed.length===a.removed.length&&removed.every((i,n)=>i===a.removed[n]),'删除清单不符，未写入。')
}
function compatible(k,s){
 if(k==='gear'){
  const m=s._MysetParam;
  return s._MysetParam_ver===20240409034128n&&s._MysetEquipWork_ver===20240826032059n&&m._EquipIndex_ver===20240409034123n&&s._ArmorPigment_ver===20240409034133n&&m._EquipIndex.Index.length===15&&s._MysetEquipWork.length===15&&s._MysetEquipWork.every(z=>z.EquipmentAccessoryIdArray.length===3&&z.BowgunCustomizeId.length===4)
 }
 if(k==='bag')return s._PouchItem_ver===20240605000450n&&s._FixItemVisibleFlag.b8190ec9===32;
 return s._Items_ver===20230217083031n&&s._Symbol_ver===20230217083034n
}
const blankPiece={FreeVal0:0,FreeVal1:0,Category:-1,IsNone:0,GenderType:-1,InsectId:-1,InsectEquipId:-1,EquipmentAccessoryIdArray:[-1,-1,-1],BowgunCustomizeId:[-1,-1,-1,-1]};
function copyGear(src,dst,io){
 const a=src?._MysetParam,b=dst._MysetParam;
 io.rawName(b,'MysetName',a?.MysetName??' ','_EquipIndex_ver');
 io.scalar(b,'IsEmpty',a?.IsEmpty??1);
 io.scalar(b._EquipIndex,'InitVersion',a?._EquipIndex.InitVersion??1);
 for(let j=0;j<15;j++){
  io.array(b._EquipIndex,'Index',j,a?._EquipIndex.Index[j]??-1);
  const p=src?._MysetEquipWork[j]||blankPiece,z=dst._MysetEquipWork[j];
  for(const k of Object.keys(blankPiece)){
   if(Array.isArray(p[k]))p[k].forEach((v,l)=>io.array(z,k,l,v));
   else io.scalar(z,k,p[k])
  }
 }
 for(const s of ['A','B']){
  const k='Color'+s,t='_IsApply'+s,y=dst._ArmorPigment,x=src?._ArmorPigment;
  requireValid(y[k].length===5&&y[t].b8190ec9===5&&(!x||x[k].length===5&&x[t].b8190ec9===5));
  for(let j=0;j<5;j++)io.array(y,k,j,x?.[k][j]??255);
  io.array(y[t],'861ab707',0,x?.[t]['861ab707'][0]??0)
 }
}
function apply(d,changes,meta,io){
 const result={gear:d.gear,bag:d.bag,wheel:d.ws};
 for(const [n,k] of kinds.entries()){
  const code='layout:'+n;
  if(!Object.hasOwn(changes,code))continue;
  const a=changes[code],rows=result[k];
  validate(k,a,meta);
  if(k==='gear')requireValid(d.e._EquipMySet_ver===20241028234233n);
  // 一律从整理前的深拷贝读取，交换、连续插入与随后复制不会读到已改写的槽。
  const base=result[k]=structuredClone(rows);
  const empty=base[meta.order[k].indexOf(-1)];
  a.order.forEach((j,i)=>{
   if(meta.order[k][i]===j)return;
   const src=j<0?null:base[j],dst=rows[i];
   requireValid(compatible(k,dst)&&(!src||compatible(k,src)),'该预设的存档版本暂不支持整理。');
   if(k==='gear')return copyGear(src,dst,io);
   if(k==='bag'){
    io.rawName(dst,'Name',src?.Name??'','_PouchItem_ver');
    P.copyOrder(src||empty||d.t,dst,io);
    if(!src)io.array(dst._FixItemVisibleFlag,'861ab707',0,0);
    dst._PouchItem.forEach((z,l)=>{for(const key of ['ItemIdFixed','Num'])io.scalar(z,key,src?._PouchItem[l][key]??0)})
   }else{
    io.rawName(dst,'Name',src?.Name??'','_Items_ver');
    for(const key of ['IconCategory','IconType','IconColorTypeValue'])io.scalar(dst._Symbol,key,src?._Symbol[key]??(key==='IconCategory'?-1:0));
    dst._Items.forEach((z,l)=>{
     io.scalar(z,'Type',src?._Items[l].Type??-1);
     io.scalar(z,'Value',src?._Items[l].Value??0)
    })
   }
  })
 }
 return result
}
module.exports={layout,apply};

