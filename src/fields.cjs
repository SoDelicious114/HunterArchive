// 按 kvasszn/ree-save-editor 的公开字段表与类型定义进行只读分析。过滤社交和账号字段。
const dict=require('./dict.json'), assert=require('node:assert/strict');
function hash(s){
  const b=Buffer.from(s);
  const rol=(v,b)=>(v<<b)|(v>>>(32-b));
  const key=v=>Math.imul(rol(Math.imul(v,0xcc9e2d51),15),0x1b873593);
  let m=-1,i=0;
  for(;i+4<=b.length;i+=4)m=Math.imul(rol(m^key(b.readInt32LE(i)),13),5)+0xe6546b64|0;
  if(i<b.length)m^=key(b.readUIntLE(i,b.length-i));
  m^=b.length;m=Math.imul(m^(m>>>16),0x85ebca6b);m=Math.imul(m^(m>>>13),0xc2b2ae35);
  return ((m^(m>>>16))>>>0).toString(16);
}
const fieldNames=new Map();
for (const v of Object.values(dict)) for(const a of v.fields){
  const s=a.name.replace(/^STRUCT_(.*)_[vm]$/,'$1');fieldNames.set(hash(s),s);
}
const allowed=['_CharacterEdit_Hunter','_CharacterEdit_Hunter_ver','_CustomShortcutMySet','_ItemMySet','_ItemRecipe','_Data','_BasicData','_Story','_Item','_HunterProfile','PlayTime','PlayStartDateTime','Active','_Album','_Collection','_Mission','_EnemyReport','_Equip','_QuestRecord'];
function parse(sys=false,bytes=null,locations=null) {
 assert(Buffer.isBuffer(bytes));const b=bytes;
 let p=0,depth=0,budget=0;
 function u32(){const x=b.readUInt32LE(p);p+=4;return x;}
 function align(n){const from=p;p=(p+n-1)&~(n-1);if(n>=8&&locations?.packing)locations.packing.push({start:from,old:p,align:n})}
 function field(t,save,size=null){
  if(t===17)return obj(save);
  if(t===0xffffffff){
    const type=u32(),sz=u32(),len=u32(),kind=u32();
    budget+=len;if(budget>14000000||len>1e7||kind>1||len>(b.length-p)/Math.max(1,kind?8:sz))throw Error('无效数组 '+[p,type,sz,len,kind]);
    if(kind===1&&b.readUInt32LE(p)===0xffeeffee)p+=4+len*4;
    const out=save?[]:null;
    for(let i=0;i<len;i++){const v=kind===1?obj(save):field(type,save,sz);if(save)out.push(v);}
    return out;
  }
  if(t===15){
    align(4);const n=2*u32(),start=p;p+=n;
    if(p>b.length)throw Error('字符串超出存档边界');
    return save?b.toString('utf16le',start,p).replace(/\0+$/,''):null;
  }
  if(t===0||t>16)throw Error('字段类型未知 '+[p,t,size]);
  const sz=size??u32();align(sz);const at=p;p+=sz;
  if(!save)return null;
  if(t===16)return b.subarray(at,p);
  if(t===11)return b.readFloatLE(at);
  if(t===12)return b.readDoubleLE(at);
  if(sz===8)return t===10?b.readBigUInt64LE(at):b.readBigInt64LE(at);
  return [1,3,5,7].includes(t)?b.readIntLE(at,sz):b.readUIntLE(at,sz);
 }
 function obj(save){
   if(++depth>90)throw Error('存档嵌套异常');
   const n=u32(),id=u32().toString(16);
   const name=dict[id]?.name||id;
   if(n>10000)throw Error('字段数异常 '+[p,n,id]);
   const out=save?Object.create(null):null;
   const track=save&&locations?.cuts&&(name==='app.savedata.cUserSaveParam'||name==='app.savedata.cHunterProfileParam');
   if(track)locations.cuts.set(out,[]);
   for(let i=0;i<n;i++){
     const h=u32().toString(16),t=u32();
     const k=save?(fieldNames.get(h)||h):'';
     let take=save;
     if(name==='app.savedata.cUserSaveParam')take=save&&allowed.includes(k);
     if(name==='app.savedata.cBasicParam'&&t===15)take=save&&['CharName','OtomoName','PugeeName','SeikretName'].includes(k);
     if(t===15&&!(sys&&name==="app.savedata.cCharaMakeRecipe_Metadata"&&["Password","Name"].includes(k))&&!['CharName','OtomoName','PugeeName','SeikretName'].includes(k)&&!(k==="Name"&&["app.savedata.cCustomShortcutParam","app.savedata.cItemMySet"].includes(name))&&!(k==="MysetName"&&name==="app.savedata.cMysetBaseParam"))take=false;
     if(name==='app.savedata.cItemParam')take=save&&['_ShortcutPallet','_BoxItem','_PouchItem','_PouchShell','_ItemFoundFlag','_ItemCheckedFlag','_FixItemVisibleFlag','_ItemOrder','ShellOrder'].includes(k);
     const start=p;
     const v=field(t,take);
     if(take && locations && ((name==='app.savedata.cUserSaveParam'&&k==='PlayTime')||(name==='app.savedata.cHunterProfileParam'&&['Counter','CurrentPose','CurrentFacialExpression','CurrentBackground'].includes(k))||['app.savedata.cArmorPigment','app.savedata.cProfileTopParam','app.savedata.cProfileWidgetParam','app.savedata.cBossReportParam','app.savedata.cZakoReportParam','app.savedata.cAnimalReportParam','app.savedata.cAnimalFishingReportParam','app.savedata.cProfileAnimalCapturePerStageParam','app.savedata.cProfileClearNumPerCategoryParam','app.savedata.cProfileClearNumPerStageParam','app.savedata.cBasicParam','app.savedata.cCustomShortcutMysetData','app.savedata.cCustomShortcutParam','app.savedata.cShortcutItemParam','app.savedata.cShortcutPalletParam','app.savedata.cSymbolIconParam','app.savedata.cItemRecipeParam','app.savedata.cItemMySet','app.savedata.cItemMySetData','app.savedata.cItemWork','app.savedata.cItemOrderParam','app.savedata.cAccessoryWork','app.savedata.cEquipWork','app.savedata.cEquipIndex','app.savedata.cMysetBaseParam','app.savedata.cMysetEquipWork','app.savedata.cEquipMyset'].includes(name)||name.startsWith("app.savedata.cCharacterEdit_")||k==="861ab707")){
       if(!locations.has(out))locations.set(out,Object.create(null));
       locations.get(out)[k]={start,end:p,t,value:v};
     }
     align(4);
     if(track)locations.cuts.get(out).push({key:k,start:start-8,end:p,t});
     if(take)out[k]=v;
   }
   depth--;return out;
 }
 const roots=[];
 while(p<b.length){
   const h=u32().toString(16);
   roots.push([h,obj(true)]);
 }
 assert.equal(p,b.length);
 return roots;
}
module.exports={parse,hash};

