'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const {open,edit,profile,sha}=require('./engine.cjs');
const files=['data001Slot.bin','data00-1.bin','SS1_data001Slot.bin'],target=files[0];
const guard=(ok,text)=>{if(!ok)throw Error(text)};
const exe=(name,args)=>cp.execFileSync(path.join(process.env.SystemRoot||'C:/Windows','System32',name),args,{windowsHide:true,timeout:7000,encoding:'utf8',maxBuffer:1024*1024});
function gameState(){
 try{const lst=exe('tasklist.exe',['/FO','CSV','/NH']);if(!lst.includes('","'))return 'unknown';return /"(MonsterHunter.*?|Wilds)\.exe"/i.test(lst)?'running':'idle'}catch{return 'unknown'}
}
const S=require('./slots.cjs'),Gallery=require('./gallery.cjs');
const albumFile=n=>/^SS[0-9]{1,2}_data[0-9]{3}Slot\.bin$/i.test(n);
const validFiles=names=>Array.isArray(names)&&names.length<=35&&names[0]===target&&names[1]===files[1]&&names.slice(2).every(albumFile)&&new Set(names).size===names.length;
function sourceId(value){
 const s=String(value).trim();
 if(!/^(?:[1-9][0-9]{0,9}|[0-9]{17})$/.test(s))return null;
 let n=BigInt(s);if(s.length===17)n-=0x0110000100000000n;
 return n>0n&&n<=0xffffffffn?Number(n):null
}
function steamRoots(){
 const roots=[path.join(process.env['ProgramFiles(x86)']||'C:/Program Files (x86)','Steam')];
 if(process.env.ProgramFiles)roots.push(path.join(process.env.ProgramFiles,'Steam'));
 try{const key=exe('reg.exe',['query','HKCU\\Software\\Valve\\Steam','/v','SteamPath']).match(/REG_SZ\s+([^\n\r]+)/);if(key)roots.unshift(key[1].trim())}catch{}
 return roots;
}
const readFile=(dir,k)=>{const p=path.join(dir,k),st=fs.lstatSync(p);guard(st.isFile()&&!st.isSymbolicLink()&&st.size>0&&st.size<33554432,'存档文件类型或容量异常。');return fs.readFileSync(p)};
const writeNew=(p,b)=>{fs.writeFileSync(p,b,{flag:'wx',flush:true});guard(sha(fs.readFileSync(p))===sha(b),'文件写入复核异常。')};
class Vault{
 constructor(dir,base,game=gameState){
  this.dir=path.resolve(dir);this.game=game;this.slot=null;this.external=null;
  const match=this.dir.replaceAll('\\','/').match(/\/userdata\/([1-9]\d{0,9})\/2246340\/remote\/win64_save$/i);
  guard(match&&sourceId(match[1]),'请选中 Steam 的 userdata 下，本作 2246340 / remote / win64_save 文件夹。');
  this.account=Number(match[1]);this.backupDir=path.resolve(base,'Backups',match[1]);
  guard(!this.backupDir.toLowerCase().startsWith(this.dir.toLowerCase()),'备份必须位于独立目录。');
 }
 preview(){
  // 只读角色摘要，选定猎人后才加载相册、物品库和备份。
  guard(!fs.lstatSync(this.dir).isSymbolicLink(),'不支持目录链接。');
  const data=readFile(this.dir,target);
  const slots=S.list(open(data,this.account)).filter(s=>s.active).map(({i,name,cat,rank})=>({i,name,cat,rank}));
  return {slots,hash:sha(data),time:fs.statSync(path.join(this.dir,target)).mtimeMs};
 }
 snapshot(){
  guard(!fs.lstatSync(this.dir).isSymbolicLink(),'不支持目录链接。');
  const listed=fs.readdirSync(this.dir);
  const names=[...files.slice(0,2),...listed.filter(albumFile).sort()];
  guard(validFiles(names)&&names.every(n=>listed.includes(n))&&!listed.some(n=>!names.includes(n)&&/\.bin$/i.test(n)),'存档目录缺少角色或系统文件，或含有未知存档。');
  const buffers=names.map(k=>readFile(this.dir,k));
  return {names,buffers,hashes:buffers.map(sha),time:fs.statSync(path.join(this.dir,target)).mtimeMs};
 }
 load(selected=this.slot){
  const r=this.snapshot();
  let d=open(r.buffers[0],this.account);
  if(selected!==null&&d.chars[selected]?.Active&&d.slot!==selected)d=open(r.buffers[0],this.account,selected);
  const out=profile(d),library=Gallery.library(r.buffers[1],this.account,d.c);
  this.hashes=r.hashes;this.names=r.names;this.name=out.stats.name;this.slot=d.slot;
  this.photos=Gallery.photos(r.names.slice(2).map((n,i)=>[n,r.buffers[i+2]]),this.account,d.c);
  this.external=null;
  return {...out,library,photos:this.photos.map(({p,j,time},i)=>({i,p,j,time})),slots:S.list(d),slot:d.slot,source:this.dir,time:r.time,hash:r.hashes[0],backups:this.list(),game:this.game()};
 }
 photo(i){
  const p=this.photos[i];guard(Number.isInteger(i)&&p,'没有这张游戏照片。');
  const b=readFile(this.dir,p.name);guard(sha(b)===this.hashes[this.names.indexOf(p.name)],'相册已更新，请重新读取。');
  return Gallery.image(b,p)
 }
 select(i){
  const r=this.current();guard([0,1,2].includes(i)&&open(r.buffers[0],this.account).chars[i].Active,'所选槽位没有猎人。');
  return this.load(i)
 }
 prepareHistory(id){
  this.external=null;
  const b=this.verifyBackup(id),file=path.join(this.backupDir,id,target),d=open(b.buffers[0],this.account),token=crypto.randomUUID();
  this.external={token,file,hash:b.hashes[0],id:this.account,history:id};
  const slots=S.list(d);
  for(const s of slots.filter(t=>t.active)){
   const a=require('./honor.cjs').progress(d.chars[s.i]).filter(r=>r.kind==='主线使命');
   if(a.length)s.story=a.filter(x=>x.done).length+' / '+a.length+' 条主线使命'
  }
  return {token,slots,name:'备份中的角色进度',history:true,foreign:false}
 }
 prepare(file,value){
  this.external=null;const dir=path.dirname(file),name=path.basename(file);
  guard(/\.bin$/i.test(name)&&!/^SS\d+_|^data00-1\.bin/i.test(name),'请选角色文件 data001Slot.bin。');
  const bytes=readFile(dir,name);guard(bytes.length<3200000,'角色档过大。');
  const sourcePath=file.replaceAll('\\','/').match(/\/userdata\/(\d+)\/2246340\//i);
  const candidates=[];
  if(value){const n=sourceId(value);guard(n,'请填写有效的来源 Steam 数字 ID。');candidates.push(n)}
  else{
   if(sourcePath)candidates.push(Number(sourcePath[1]));
   try{const album=readFile(dir,files[2]);if(album.toString('ascii',0,4)==='DSSS'&&album.readUInt32LE(8)===2)candidates.push(album.readUInt32LE(16))}catch{}
   candidates.push(this.account)
  }
  for(const id of new Set(candidates)){
   let d;try{d=open(bytes,id)}catch{continue}
   const token=crypto.randomUUID();this.external={token,file,hash:sha(bytes),id};
   return {token,slots:S.list(d),name,foreign:id!==this.account}
  }
  throw Error('无法读取来源档。请选择正确版本的角色文件，必要时填写原作者提供的 Steam 数字 ID。')
 }
 transfer(v){
  this.safe();const cur=this.current(),to=v?.to,from=v?.from;
  guard([0,1,2].includes(to)&&[0,1,2].includes(from)&&v.hash===this.hashes[0],'请重新确认来源与目标槽位。');
  const d=open(cur.buffers[0],this.account,this.slot),targetChar=d.chars[to];let src=d;
  if(v.token){
   const rec=this.external;guard(rec&&rec.token===v.token,'请重新选择来源文件。');
   const file=rec.history?this.verifyBackup(rec.history).buffers[0]:readFile(path.dirname(rec.file),path.basename(rec.file));
   guard(sha(file)===rec.hash,'来源存档已变化，请重新选择。');
   guard(sha(file)!==v.hash||to!==from,'不能将同一存档的同一槽复制到自身。');
   src=open(file,rec.id,from);
  }else guard(from!==to,'请选择另一个目标槽位。');
  guard(v.confirm===to+1&&(targetChar.Active?v.overwrite===targetChar._BasicData.CharName:v.overwrite===null),'目标槽已有角色，请先确认覆盖。');
  let candidate=S.copy(d,to,src,from);
  if(v.trial!==undefined){
   guard(!v.token&&!targetChar.Active&&from===this.slot&&v.trial&&Object.keys(v.trial).length>0&&Object.keys(v.trial).every(k=>/^face:[0-9]+$/.test(k)),'试妆仅允许使用当前角色和空槽位。');
  }
  const extra={...(v.trial||{})};
  if(v.newName!==undefined&&v.newName!==''){
   const error=require('./name-rules.js').problem(v.newName);guard(!error,error);
   if(v.newName!==src.chars[from]._BasicData.CharName)extra['name:0']=v.newName;
  }
  if(Object.keys(extra).length)candidate=edit(candidate,this.account,extra,to);
  return this.commit(candidate,(v.trial?'试妆':v.token?'导入':'复制')+'前 · 目标槽 '+(to+1),to)
 }
 current(){
  const a=this.snapshot();guard(this.hashes&&this.names.join()===a.names.join()&&a.hashes.join()===this.hashes.join(),'存档在其他地方更新过，已停止写入。请重新读取后再操作。');return a
 }
 safe(){
  const g=this.game();guard(g==='idle',g==='running'?'请先正常退出游戏，再保存或还原。':'无法核实游戏进程，已暂停写入。');
 }
 list(){
  if(!fs.existsSync(this.backupDir))return [];
  const entries=[];
  for(const id of fs.readdirSync(this.backupDir).filter(x=>/^\d{13}-[a-f0-9]{10}$/.test(x)).sort().reverse()){
   try{const obj=this.verifyBackup(id,false);entries.push(obj)}catch{}
  }
  return entries;
 }
 verifyBackup(id,full=true){
  guard(/^\d{13}-[a-f0-9]{10}$/.test(id),'备份编号无效。');
  const folder=path.join(this.backupDir,id);guard(!fs.lstatSync(folder).isSymbolicLink(),'备份目录异常。');
  const r=JSON.parse(readFile(folder,'manifest.json').toString('utf8'));
  guard(r.account===this.account&&r.id===id&&validFiles(r.files||files)&&r.hashes.length===(r.files||files).length&&r.time===Number(id.slice(0,13)),'备份与当前账户不符。');
  if(full){const buffers=(r.files||files).map(n=>readFile(folder,n));guard(buffers.map(sha).join()===r.hashes.join(),'备份文件已改变，不能还原。');return {...r,buffers}}
  return {id,hash:r.hashes[0],time:r.time,sourceTime:r.sourceTime,kind:r.kind,name:r.name};
 }
 backup(a,kind){
  const time=Date.now(),id=time+'-'+crypto.randomBytes(5).toString('hex'),folder=path.join(this.backupDir,id);
  const detail={id,slot:this.slot,files:a.names,account:this.account,hashes:a.hashes,name:this.name,kind,time,sourceTime:a.time};
  fs.mkdirSync(this.backupDir,{recursive:true});fs.mkdirSync(folder);
  a.names.forEach((n,i)=>writeNew(path.join(folder,n),a.buffers[i]));
  writeNew(path.join(folder,'manifest.json'),Buffer.from(JSON.stringify(detail,null,2)));
  this.verifyBackup(id);return id
 }
 manual(){
  const a=this.current();open(a.buffers[0],this.account);
  this.backup(a,'手动备份');return this.list()
 }
 commit(bytes,kind,slot=this.slot){
  const checked=open(bytes,this.account,slot);profile(checked);this.safe();const a=this.current();
  guard(sha(bytes)!==a.hashes[0],'所选角色档和当前存档完全一致。');
  const id=this.backup(a,kind),file=path.join(this.dir,target),tmp=path.join(this.dir,'.ha-'+crypto.randomUUID()+'.tmp');
  try{
   writeNew(tmp,bytes);this.safe();this.current();
   fs.renameSync(tmp,file);
   const readback=readFile(this.dir,target);guard(readback.equals(bytes),'写后核对异常，请查看备份 '+id);
   open(readback,this.account,slot);
  }finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}
  return this.load(slot)
 }
 apply(changes){this.safe();const a=this.current();return this.commit(edit(a.buffers[0],this.account,changes,this.slot),'编辑前备份')}
 restore(id){this.safe();const b=this.verifyBackup(id);this.current();return this.commit(b.buffers[0],'还原前备份',null)}
}
module.exports={sourceId,Vault,gameState,steamRoots,files};
