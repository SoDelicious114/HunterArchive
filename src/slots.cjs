'use strict';
const E=require('./engine.cjs'),crypto=require('node:crypto'),L=require('./library.json');
const check=(v,msg='来源与目标的角色结构不一致。')=>{if(!v)throw Error(msg)};
const allowed=new Set('Active _BasicData _Story _Item _ItemRecipe _ItemMySet _CustomShortcutMySet _Mission _Dialogue _StartMenu _CharacterEdit_Hunter _CharacterEdit_Palico _Environment _Environment_Other WorldTimeRealSecond _Equip _Event _Camp _Quest _InstantQuestHistory _Dining _Ship _ExField _SubOrder _Barter _Tutorial _Animal _FreeFlag _Context LoadingPlLayout _Map _CharacterEdit_Seikret _CharacterEdit_NPC _Collection _EnemyReport PlayTime _Player _Otomo PlayStartDateTime _LargeWorkshop _SortModes _Discovery _Boost _Pugee _FieldIntro _DeliveryBounty'.split(' '));
const profileKeys=new Set('_ProfileTop _Equip _Medal _MedalChecked _Title _NamePlate _Pose CurrentPose _FacialExpression CurrentFacialExpression _Background CurrentBackground _CameraOffset InitVersion Counter _QuestClearCounter _FacilityBoostCounter _AnimalCapturePerStage _FishCapturePerStage _AnimalMiniGamePlayNum _FishMiniGamePlayNum'.split(' '));
function list(d){
 return d.chars.map((c,i)=>{
  if(!c.Active)return {i,active:false};
  const point=E.unpackN(c._BasicData.HunterPoint),p=c._Equip._EquipBox[c._Equip._EquipIndex.Index[0]];
  return {i,active:true,name:c._BasicData.CharName,cat:c._BasicData.OtomoName,rank:L.ranks.filter(x=>x<=point).length,play:c.PlayTime,type:p?L.types[p.FreeVal0]:'',gear:c._Equip._EquipMySet.filter(s=>!s._MysetParam.IsEmpty).length};
 });
}
function layout(d,i){
 const c=d.chars[i],a=d.loc.cuts.get(c),h=d.loc.cuts.get(c._HunterProfile);
 check(a?.length===118&&h?.length===31&&d.root[0][1]._Data_ver===20241028234356n,'仅支持已核对版本的 Steam 角色迁移。');
 function rows(fields,keys,prefix){
  return fields.map(x=>({...x,name:prefix+x.key,take:keys.has(x.key)}))
 }
 return [...rows(a.filter(x=>x.key!=='_HunterProfile'),allowed,''),...rows(h,profileKeys,'profile.')].sort((x,y)=>x.start-y.start)
}
function range(d,start,end,offset){
 // 序列化过程中所有 8/16 字节对齐点以新地址重新计算。只替换填充，未解析字段保留。
 const ar=d.loc.packing,bytes=d.o.plain,parts=[];
 let l=0,h=ar.length,at=start,p=offset;
 while(l<h){const mid=(l+h)>>>1;if(ar[mid].start<start)l=mid+1;else h=mid}
 for(let i=l;i<ar.length&&ar[i].start<end;i++){
  const a=ar[i];check(a.start>=at&&a.old<=end);
  if((p-at)%a.align===0)continue;
  if(at<a.start){parts.push(bytes.subarray(at,a.start));p+=a.start-at}
  const padding=(a.align-p%a.align)%a.align;if(padding)parts.push(Buffer.alloc(padding));
  p+=padding;at=a.old;
 }
 parts.push(bytes.subarray(at,end));return Buffer.concat(parts)
}
function canonical(d,from,to){
 // 不含对齐填充的原始字节摘要，覆盖未知字段与有意保留的账号资料。
 const hash=crypto.createHash('sha256'),plain=d.o.plain;
 let at=from,ar=d.loc.packing,l=0,h=ar.length;
 while(l<h){const mid=(l+h)>>>1;if(ar[mid].start<from)l=mid+1;else h=mid}
 for(let j=l;j<ar.length&&ar[j].start<to;j++){
  const a=ar[j];if(a.start===a.old)continue;
  hash.update(plain.subarray(at,a.start));at=a.old;
 }
 return hash.update(plain.subarray(at,to)).digest('hex')
}
function copy(target,to,source,from){
 check(Number.isInteger(to)&&to>=0&&to<3&&Number.isInteger(from)&&from>=0&&from<3&&source.chars[from]?.Active===1,'请选择有效的来源角色和目标槽位。');
 check(!(from===to&&target===source),'不能将角色复制到原槽位。');
 const dest=layout(target,to),src=layout(source,from),parts=[],manifest=[];
 let pos=0,end=0;
 function push(d,a,b){
  check(a<=b);const payload=range(d,a,b,pos);parts.push(payload);pos+=payload.length;
  manifest.push(canonical(d,a,b))
 }
 for(let i=0;i<dest.length;i++){
  const x=dest[i],y=src[i];check(x.name===y.name&&x.t===y.t);
  if(x.key.endsWith('_ver'))check(canonical(target,x.start,x.end)===canonical(source,y.start,y.end),'两个角色字段版本不同，请先在同版本游戏中保存后再导入。');
  if(!x.take)continue;
  push(target,end,x.start);push(source,y.start,y.end);end=x.end
 }
 push(target,end,target.o.plain.length);
 const plain=Buffer.concat(parts);check(!plain.equals(target.o.plain),'目标槽已经有完全相同的进度。');
 const candidate=require('./envelope.cjs').resize(plain,target),test=E.open(candidate,target.account,to);
 check(test.o.plain.equals(plain));E.profile(test);
 let previous=0;const verify=[];
 for(const x of layout(test,to))if(x.take){verify.push(canonical(test,previous,x.start),canonical(test,x.start,x.end));previous=x.end}
 verify.push(canonical(test,previous,plain.length));
 check(manifest.length===verify.length&&verify.every((v,j)=>v===manifest[j]),'角色进度或目标保护字段未通过核对。');
 return candidate
}
module.exports={list,copy,layout,canonical};

