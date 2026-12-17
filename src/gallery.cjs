'use strict';
const {parse}=require('./fields.cjs'),{unpack}=require('./parts.cjs'),Face=require('./portrait.cjs'),{createHash}=require('node:crypto');
const valid=s=>typeof s==='string'&&/^[A-Za-z0-9]{12}$/.test(s);
const fingerprint=h=>createHash('sha256').update(JSON.stringify(h,(_,v)=>typeof v==='bigint'?String(v):v)).digest('hex');
function library(raw,account,c){
 const id=fingerprint(c._CharacterEdit_Hunter),records=[];
 try{
  const sys=parse(true,unpack(raw,account).plain)[0][1]._Data._SystemCommon;
  const entries=sys._CharaMakeRecipes._HunterRecipes;
  if(entries.length!==36)throw Error();
  for(const [i,e] of entries.entries()){
   const m=e._Metadata,flag=k=>Boolean(m[k]?.['861ab707']?.[0]&1);
   if(!flag('_IsFilled'))continue;
   const key=fingerprint(e._Data),face=Face.profile({_CharacterEdit_Hunter:e._Data,_CharacterEdit_Hunter_ver:e._Data_ver}).map(x=>x.val);
   records.push({i,key,name:m.Name?.slice(0,60)||'未命名',code:valid(m.Password)?m.Password:'',saved:flag('_IsDownloaded')?'已下载':flag('_IsUploaded')?'已分享':'本机',face,match:key===id})
  }
  return {id,records,last:sys.LastUserIndex}
 }catch{return {id,records:[],unknown:true}}
}
function photos(blobs,account,c){
 const entries=new Map();
 for(const [p,page] of c._Album._PageInfo.entries())for(const [j,item] of page._PhotoInfo.entries()){
  if(!item.EmptyFlag&&item.PhotoSaveDateTime>0n)entries.set(j+':'+item.PhotoSaveDateTime,{p,j,time:Number(item.PhotoSaveDateTime)*1000})
 }
 const out=[];
 for(const [name,b] of blobs){
  if(b.length!==3146508||b.toString('ascii',0,4)!=='DSSS'||b.readUInt32LE(16)!==account||b.readUInt32LE(32)!==0x7ba30cc2)continue;
  for(let j=0;j<12;j++){
   const entry=entries.get(j+':'+b.readBigUInt64LE(3146216+j*8));
   const a=108+j*262176,n=b.readUInt32LE(a+4)+8;
   if(!entry||n>262144||n<20||b.toString('ascii',a,a+4)!=='RIFF'||b.toString('ascii',a+8,a+12)!=='WEBP')continue;
   out.push({...entry,name,a,n})
  }
 }
 return out.sort((x,y)=>y.time-x.time)
}
function image(b,p){
 if(!p||b.length<p.a+p.n)throw Error('找不到照片。');
 return 'data:image/webp;base64,'+b.subarray(p.a,p.a+p.n).toString('base64')
}
const host='mhwilds.gamertw.com';
async function publicPicture(code){
 if(!valid(code))throw Error('捏脸码为 12 位字母和数字，区分大小写。');
 const https=require('node:https');
 const fetch=ext=>new Promise((resolve,reject)=>{
  const url='https://'+host+'/character-creation/'+code+'.'+ext;
  const req=https.get(url,{headers:{Accept:'image/png,image/webp,image/jpeg','User-Agent':'HunterArchive/1.2'},signal:AbortSignal.timeout(7500)},res=>{
   if(res.statusCode!==200){res.resume();resolve(null);return}
   let n=0;const data=[];
   res.on('error',reject);
   res.on('data',part=>{n+=part.length;if(n>10*1024*1024){res.destroy(Error('图像过大'));return}data.push(part)});
   res.on('end',()=>{
    const b=Buffer.concat(data),mime=b.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'png':b.subarray(0,3).toString('hex')==='ffd8ff'?'jpeg':b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'?'webp':null;
    resolve(mime?{url,src:'data:image/'+mime+';base64,'+b.toString('base64')}:null)
   })
  });
  req.on('error',reject)
 });
 let failed=0;
 for(const ext of ['png','webp','jpg','jpeg']){
  try{const r=await fetch(ext);if(r)return r}catch{failed++;if(failed>=2)break}
 }
 if(failed)throw Error('暂时连接不到公开图库。可直接打开游戏内的下载外观方案。');
 throw Error('公开图库未收录此码的图片。请核对大小写，或在游戏内下载外观方案并保存到本机。')
}
module.exports={library,photos,image,valid,publicPicture};

