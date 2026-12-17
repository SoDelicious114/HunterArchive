'use strict';
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const releaseKey=crypto.createPublicKey({key:require('./release-key.json'),format:'jwk'});
const maxBytes=24*1024*1024;
const valid=v=>typeof v==='string'&&/^(?:0|[1-9]\d{0,5})(?:\.(?:0|[1-9]\d{0,5})){2}$/.test(v);
function check(cond,msg='更新包校验失败，已保留当前版本。'){if(!cond)throw Error(msg)}
function compare(a,b){
 check(valid(a)&&valid(b),'版本号无效。');
 const x=a.split('.').map(Number),y=b.split('.').map(Number);
 return x[0]-y[0]||x[1]-y[1]||x[2]-y[2]
}
function verify(data,v,key=releaseKey){
 check(Buffer.isBuffer(data)&&data.length>64&&data.length<=maxBytes);
 const payload=data.subarray(64);
 check(crypto.verify(null,payload,key,data.subarray(0,64)),'更新包签名不符。已拒绝安装。');
 const m=JSON.parse(payload.toString('utf8'));
 check(valid(v)&&m.version===v&&m.app==='HunterArchive');
 check(m.format===1&&m.runtime==='43.3.0','新版需要更换运行库，请下载完整便携版。');
 check(Array.isArray(m.files)&&m.files.length<=256);
 const names=new Map(),seen=new Set();
 for(const [name,text] of m.files){
  check(typeof name==='string'&&/^[a-zA-Z0-9_-]{1,72}\.(cjs|js|css|html|png|svg|txt|json)$/.test(name)&&!seen.has(name.toLowerCase())&&!/^(con|prn|aux|nul|com\d|lpt\d)\./i.test(name));
  check(typeof text==='string');
  const content=Buffer.from(text,'base64');check(text===content.toString('base64'));
  seen.add(name.toLowerCase());names.set(name,content)
 }
 for(const name of ['index.html','ui.js','desktop.cjs','preload.cjs','package.json'])check(names.has(name));
 const pkg=JSON.parse(names.get('package.json').toString('utf8'));
 check(pkg.version===v&&pkg.name==='hunter-archive'&&pkg.main==='main.cjs');
 return names
}
function store(root,base,key=releaseKey){
 const stateFile=path.join(root,'state.json');
 const read=()=>{try{
  const s=JSON.parse(fs.readFileSync(stateFile,'utf8'));
  return {active:valid(s.active)?s.active:null,pending:valid(s.pending)?s.pending:null}
 }catch{return {active:null,pending:null}}};
 function persist(s){
  fs.mkdirSync(root,{recursive:true});
  const stage=path.join(root,crypto.randomUUID()+'.tmp');
  fs.writeFileSync(stage,JSON.stringify(s),{flag:'wx',flush:true});
  fs.renameSync(stage,stateFile)
 }
 function folder(v){check(valid(v));return path.join(root,'v'+v)}
 function checked(v){
  const dir=folder(v),file=path.join(dir,'signed.hau');
  check(!fs.lstatSync(dir).isSymbolicLink()&&fs.lstatSync(file).isFile()&&fs.statSync(file).size<=maxBytes);
  const files=verify(fs.readFileSync(file),v,key);
  check(fs.readdirSync(dir).length===files.size+1);
  for(const [name,buf] of files){
   const f=path.join(dir,name),stat=fs.lstatSync(f);
   check(stat.isFile()&&stat.size===buf.length&&fs.readFileSync(f).equals(buf))
  }
  return dir
 }
 function install(bytes,v,current){
  check(compare(v,current)>0&&compare(v,base)>0,'此版本无需更新。');
  const files=verify(bytes,v,key);
  fs.mkdirSync(root,{recursive:true});
  const dest=folder(v);
  if(fs.existsSync(dest)){
   try{checked(v);check(fs.readFileSync(path.join(dest,'signed.hau')).equals(bytes))}
   catch{fs.renameSync(dest,path.join(root,'corrupt-'+crypto.randomUUID()))}
  }
  if(!fs.existsSync(dest)){
   const stage=fs.mkdtempSync(path.join(root,'stage-'));
   fs.writeFileSync(path.join(stage,'signed.hau'),bytes,{flag:'wx',flush:true});
   for(const [file,buf] of files)fs.writeFileSync(path.join(stage,file),buf,{flag:'wx'});
   fs.renameSync(stage,dest)
  }
  checked(v);persist({active:current===base?null:current,pending:v})
 }
 function select(){
  const s=read();
  // 试运行前先移除待启动标记。未收到渲染器就绪消息时，下次启动仍使用上一版。
  if(s.pending){
   try{
    persist({active:s.active,pending:null});
    if(compare(s.pending,s.active||base)>0&&compare(s.pending,base)>0){
     const dir=checked(s.pending);
     return {dir,version:s.pending,trial:true,confirm:()=>persist({active:s.pending,pending:null})}
    }
   }catch{}
  }
  if(s.active&&compare(s.active,base)>0){
   try{return {dir:checked(s.active),version:s.active,trial:false,confirm:()=>{}}}catch{}
  }
  return {dir:null,version:base,trial:false,confirm:()=>{}}
 }
 return {install,select,reset:()=>persist({active:null,pending:null})}
}
module.exports={store,verify,valid,compare,maxBytes,check};
