'use strict';
const path=require('node:path'),fs=require('node:fs');
const {Vault,steamRoots,sourceId,files}=require('./storage.cjs');
const suffix=['2246340','remote','win64_save'];
const key=dir=>path.resolve(dir).toLowerCase();

// 只查本作标准目录，不遍历磁盘、相册或备份。手动添加的目录只在本次运行有效。
function locations(roots,extra=[]){
 const found=new Map(),seen=new Set();
 const add=dir=>found.set(key(dir),path.resolve(dir));
 const hints=[];
 for(const root of roots){
  const base=path.resolve(root,'userdata');
  if(seen.has(key(base)))continue;
  seen.add(key(base));
  if(!hints.length||fs.existsSync(base))hints.push(path.join(base,'<Steam 数字账号>',...suffix));
  let entries;
  try{entries=fs.readdirSync(base,{withFileTypes:true})}catch{continue}
  for(const e of entries){
   if(!e.isDirectory()||!/^[1-9]\d{0,9}$/.test(e.name)||!sourceId(e.name))continue;
   const dir=path.join(base,e.name,...suffix);
   if(fs.existsSync(dir))add(dir);
  }
 }
 for(const dir of extra)add(dir);
 return {dirs:[...found.values()],hints};
}

class HunterFinder{
 constructor(dataRoot,{roots=steamRoots,create=dir=>new Vault(dir,dataRoot)}={}){
  this.roots=roots;this.create=create;this.extra=new Map();this.entries=new Map();this.seq=0;
 }
 scan(folder){
  if(folder){
   // 校验路径结构后才加入列表。调用方只接受系统目录选择器返回的路径。
   const v=this.create(folder);
   this.extra.set(key(v.dir),v.dir);
  }
  const {dirs,hints}=locations(this.roots(),this.extra.values());
  const entries=new Map(),groups=[];
  for(const dir of dirs){
   const id=++this.seq;
   const group={id,dir,account:path.basename(path.resolve(dir,'../../..')),slots:[],time:0};
   const entry={dir};
   try{
    const v=this.create(dir);
    if(!fs.existsSync(path.join(dir,files[0])))group.issue='缺少 '+files[0]+'，请检查 Steam 云同步。';
    else{
     const {time,slots,hash}=v.preview();
     group.time=time;group.slots=slots;group.hash=hash;
     if(!slots.length)group.issue='三个槽位均为空。';
     else if(!fs.existsSync(path.join(dir,files[1])))group.issue='缺少 '+files[1]+'，暂时不能编辑。';
     else{entry.hash=hash;entry.slots=slots.map(s=>s.i)}
    }
   }catch(e){
    group.issue=e.message==='请选择有角色的槽位。'?'三个槽位均为空。':'角色读取失败，请检查存档完整性、访问权限和游戏版本。';
   }
   entries.set(id,entry);groups.push(group);
  }
  this.entries=entries;
  groups.sort((a,b)=>b.time-a.time||Number(a.account)-Number(b.account));
  const candidate=folder?groups.find(g=>key(g.dir)===key(folder)):groups.length===1?groups[0]:null;
  const single=candidate&&!candidate.issue&&candidate.slots.length===1?{id:candidate.id,slot:candidate.slots[0].i}:null;
  return {groups,hints,single,chosen:folder?candidate?.id:null};
 }
 resolve(id){
  const e=this.entries.get(id);
  if(!e)throw Error('检索结果已更新，请重新检索角色。');
  return e;
 }
 select({id,slot}={}){
  const entry=this.resolve(id);
  if(!entry.slots?.includes(slot))throw Error('请选择已检索到的有效角色。');
  const vault=this.create(entry.dir),data=vault.load(slot);
  if(data.hash!==entry.hash||data.slot!==slot)throw Error('角色存档已变化，请重新检索后再选择。');
  return {vault,data};
 }
}
module.exports={HunterFinder,locations};
