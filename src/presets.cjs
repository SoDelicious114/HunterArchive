'use strict';
const Forge=require('./forge.cjs');
function check(v,t='预设槽位结构不匹配，请重新读取存档。'){if(!v)throw Error(t)}
const none=a=>a.every(x=>x===-1);
const unused=r=>r.Category===-1&&r.FreeVal0===0&&r.FreeVal1===0&&none(r.EquipmentAccessoryIdArray)&&none(r.BowgunCustomizeId);
function emptyGear(s){
 const m=s._MysetParam,idx=m._EquipIndex;
 return m.IsEmpty===1&&!m.MysetName.trim()&&s._MysetParam_ver===20240409034128n&&s._MysetEquipWork_ver===20240826032059n&&m._EquipIndex_ver===20240409034123n&&idx.Index.length===15&&none(idx.Index)&&s._MysetEquipWork.length===15&&s._MysetEquipWork.every(unused)
}
const emptyBag=s=>!s.Name&&s._PouchItem_ver===20240605000450n&&s._PouchItem.every(x=>x.ItemIdFixed===0&&x.Num===0);
const emptyWheel=(s,i)=>!s.Name&&s._Items_ver===20230217083031n&&s._Symbol.IconCategory===-1&&s._Items.every(x=>x.Type===-1&&x.Value===0);
const indices=(rows,pred)=>rows.flatMap((s,i)=>pred(s,i)?[i]:[]);
function vacancies(d){
 return {gear:d.e._EquipMySet_ver===20241028234233n?indices(d.gear,emptyGear):[],bag:indices(d.bag,emptyBag),wheel:indices(d.ws,emptyWheel)}
}
function profile(d){
 const {e,t}=d,refs=e._EquipIndex.Index.slice(0,8);
 const worn=refs.length===8&&refs.every((id,j)=>Forge.fits(e,j,id))&&refs[0]!==refs[7]?{refs,parts:refs.map(i=>e._EquipBox[i].EquipmentAccessoryIdArray)}:null;
 return {spare:vacancies(d),worn,pouch:t._PouchItem.map(x=>[x.ItemIdFixed,x.Num])}
}
function origin(base,k,v,i,spare,initial){
 const creating=Object.hasOwn(v,'from');
 if(creating){
  check(typeof v.name==='string'&&v.name.trim().length>0&&v.name===v.name.trim(),'请输入有效的预设名称。');
  check(spare[k].includes(i),'目标不是可用空槽，请重新选择。');
  check(Number.isInteger(v.from)&&v.from>=-1&&!initial[k].includes(v.from),'来源预设无效。');
  if(v.from>=0){
   const z=base[k][v.from];
   check(z&&(k==='gear'?!z._MysetParam.IsEmpty:!!z.Name),'来源预设不存在。');
   return z
  }
 }
 return null
}
function copyOrder(s,b,io){
 for(const prop of ['ItemIdFixed','Index','VerticalIndex']){
  const k='ItemOrder_'+prop,a=s[k]||s._ItemOrder.map(r=>r[prop]);
  check(a.length===b[k].length);
  a.forEach((v,j)=>io.array(b,k,j,v))
 }
 const key='861ab707';
 check(s._FixItemVisibleFlag[key].length===b._FixItemVisibleFlag[key].length);
 s._FixItemVisibleFlag[key].forEach((v,j)=>io.array(b._FixItemVisibleFlag,key,j,v))
}
function seedGear(d,g,v,source,io){
 const {e}=d,m=g._MysetParam;
 check(emptyGear(g)&&Object.hasOwn(v,'from')&&Array.isArray(v.refs)&&v.refs.length===8&&Array.isArray(v.parts)&&v.parts.length===8,'请选择可用空装备槽和完整配装。');
 check(v.refs.every((r,j)=>Forge.fits(e,j,r))&&v.refs[0]!==v.refs[7],'请配齐主副武器、五件防具及护石，主副武器须为不同实物。');
 // 来源的衣装是独立编号，绝不能拿它去查装备箱。保留尾部六个预留位置。
 const cloak=(source?source._MysetParam:e)._EquipIndex.Index[8],r=g._MysetEquipWork[8];
 check(Number.isInteger(cloak)&&cloak>=-1&&cloak<=255);
 if(cloak>=0){
  const old=source?._MysetEquipWork[8];
  check(!old||old.Category===3&&old.FreeVal0===cloak,'来源的衣装记录不匹配。');
  io.array(m._EquipIndex,'Index',8,cloak);io.scalar(r,'Category',3);io.scalar(r,'FreeVal0',cloak)
 }
 const pigment=(source||e)._ArmorPigment;
 check(pigment&&g._ArmorPigment_ver===20240409034133n);
 for(const suffix of ['A','B']){
  const col='Color'+suffix,apply='_IsApply'+suffix;
  check(pigment[col].length===5&&pigment[apply].b8190ec9===5);
  pigment[col].forEach((n,i)=>io.array(g._ArmorPigment,col,i,n));
  io.array(g._ArmorPigment[apply],'861ab707',0,pigment[apply]['861ab707'][0])
 }
 for(let j=0;j<8;j++){
  const id=v.refs[j];Forge.replace(e,g,j,id,io);
  // 对同一件实物复制原方案的搭配，保留游戏已登记的扩展孔、弩配件与猎虫。
  if(source&&source._MysetParam._EquipIndex.Index[j]===id){
   const src=source._MysetEquipWork[j],dst=g._MysetEquipWork[j];
   if(src.Category===dst.Category&&src.FreeVal0===dst.FreeVal0&&src.FreeVal1===dst.FreeVal1&&src.GenderType===dst.GenderType&&!src.IsNone){
    for(const k of ['EquipmentAccessoryIdArray','BowgunCustomizeId'])src[k].forEach((n,l)=>io.array(dst,k,l,n));
    if(src.Category===1&&src.FreeVal0===10){
     const bug=e._EquipBox[src.InsectEquipId];
     if(bug?.Category_Gender===37&&bug.FreeVal0===src.InsectId)for(const k of ['InsectId','InsectEquipId'])io.scalar(dst,k,src[k])
    }
   }
  }
 }
 io.scalar(m,'IsEmpty',0)
}
module.exports={origin,profile,vacancies,seedGear,copyOrder};

