'use strict';
const crypto=require('node:crypto');
const {valid,compare,check,maxBytes}=require('./update-store.cjs');
const repo='SoDelicious114/HunterArchive',api='https://api.github.com/repos/'+repo+'/releases/latest';
const home='https://github.com/'+repo+'/releases/latest';
function allowed(url){
 const u=new URL(url);
 return !u.username&&!u.password&&!u.port&&u.protocol==='https:'&&['api.github.com','github.com','release-assets.githubusercontent.com','objects.githubusercontent.com','github-releases.githubusercontent.com'].includes(u.hostname)
}
// 独立的内存会话使用系统网络设置。保留主界面的所有联网限制，并逐次限制更新请求的目标域名。
let network;
async function connect(url,signal){
 const headers={'User-Agent':'HunterArchive-Windows','Accept':'*/*','Cache-Control':'no-cache'};
 if(process.versions.electron){
  if(!network){
   network=require('electron').session.fromPartition('hunter-release-network',{cache:false});
   network.setPermissionRequestHandler((_wc,_permission,cb)=>cb(false));
   network.webRequest.onBeforeRequest((details,cb)=>{
    try{cb({cancel:!allowed(details.url)})}catch{cb({cancel:true})}
   })
  }
  try{
   const res=await network.fetch(url,{signal,headers,redirect:'follow',credentials:'omit',cache:'no-store'});
   if(res.ok||![502,503,504].includes(res.status))return res;
   await res.body?.cancel()
  }catch(e){if(signal.aborted)throw e}
 }
 return fetch(url,{signal,headers,redirect:'manual'})
}
async function download(url,limit,signal,progress=()=>{}){
 for(let i=0;i<5;i++){
  check(allowed(url),'更新地址不受信任。');
  let response;
  try{response=await connect(url,signal)}
  catch{throw Error('暂时无法连接 GitHub，请检查网络或稍后重试。')}
  if([301,302,303,307,308].includes(response.status)){
   await response.body?.cancel();url=new URL(response.headers.get('location'),url).href;continue
  }
  check(response.ok,response.status===403||response.status===429?'GitHub 暂时限制请求，请稍后再试。':'GitHub 请求失败，状态码 '+response.status+'。');
  check(!(Number(response.headers.get('content-length'))>limit));
  const chunks=[];let total=0;
  for await(const buf of response.body){total+=buf.length;check(total<=limit);chunks.push(buf);progress(total)}
  return Buffer.concat(chunks)
 }
 throw Error('更新下载重定向过多。')
}
function inspect(data,current){
 const v=data.tag_name?.slice(1);
 check(valid(v)&&data.tag_name==='v'+v&&data.draft===false&&data.prerelease===false,'未能确认正式版本。');
 const name='HunterArchive-'+v+'.hau',asset=data.assets?.find(x=>x.name===name);
 const url='https://github.com/'+repo+'/releases/download/v'+v+'/'+name;
 const ready=!!(asset&&asset.state==='uploaded'&&asset.browser_download_url===url&&Number.isSafeInteger(asset.size)&&asset.size>64&&asset.size<=maxBytes&&/^sha256:[0-9a-f]{64}$/.test(asset.digest));
 return {version:v,available:compare(v,current)>0,notes:String(data.body||'').split('### 使用前')[0].slice(0,1800),ready,size:ready?asset.size:0,digest:ready?asset.digest:null,url}
}
function controller(current,store,read=download){
 let offer=null,prepared=null,abort;
 async function latest(){
  const response=await read(api,1024*1024,AbortSignal.timeout(18000));
  return inspect(JSON.parse(response.toString('utf8')),current)
 }
 async function checkRelease(){
  offer=null;
  const next=await latest();offer=next;
  const {version,available,notes,ready,size}=next;
  return {version,available,notes,ready,size}
 }
 async function prepare(version,progress){
  check(offer?.available&&offer.ready&&version===offer.version,'请重新检查可用版本。');
  const item=offer;
  abort=new AbortController();
  try{
   const signal=AbortSignal.any([abort.signal,AbortSignal.timeout(180000)]);
   const bytes=await read(item.url,item.size,signal,n=>progress(Math.min(99,Math.floor(n*100/item.size))));
   check(!signal.aborted&&bytes.length===item.size&&'sha256:'+crypto.createHash('sha256').update(bytes).digest('hex')===item.digest,'下载的更新不完整或校验值不符。');
   store.install(bytes,version,current);
   prepared=version;progress(100);return version
  }catch(e){
   if(abort.signal.aborted)throw Error('已取消更新。');
   throw e
  }finally{abort=null}
 }
 return {checkRelease,prepare,cancel:()=>abort?.abort(),prepared:()=>prepared}
}
module.exports={controller,inspect,allowed,home};
