'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {valid}=require('./gallery.cjs');
const ensure=(x,msg='无效的图片。')=>{if(!x)throw Error(msg)};
function imageURI(b){
 const mime=b.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'png':b.subarray(0,3).toString('hex')==='ffd8ff'?'jpeg':b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'?'webp':null;
 ensure(mime&&b.length<=16*1024*1024,'请选择 16 MB 内的 PNG、JPEG 或 WebP 图片。');
 return 'data:image/'+mime+';base64,'+b.toString('base64')
}
function read(p){
 const st=fs.lstatSync(p);ensure(st.isFile()&&!st.isSymbolicLink()&&st.size<=16*1024*1024,'图片格式或大小不受支持。');
 return imageURI(fs.readFileSync(p))
}
function linked(base,account,key,action,source){
 ensure(typeof key==='string'&&(/^[a-f0-9]{64}$/.test(key)||valid(key)),'造型编号无效。');
 const dir=path.join(base,'Portraits',String(account)),file=path.join(dir,crypto.createHash('sha256').update(key).digest('hex')+'.img');
 if(action==='link'){
  ensure(typeof source==='string'&&source.length<23500000&&/^data:image\/(?:webp|png|jpeg);base64,/.test(source));
  const data=Buffer.from(source.slice(source.indexOf(',')+1),'base64');imageURI(data);
  fs.mkdirSync(dir,{recursive:true});
  const tmp=file+'.'+crypto.randomUUID();fs.writeFileSync(tmp,data,{flag:'wx',flush:true});fs.renameSync(tmp,file);return true
 }
 if(action==='unlink'){if(fs.existsSync(file)&&!fs.lstatSync(file).isSymbolicLink())fs.unlinkSync(file);return true}
 return fs.existsSync(file)?read(file):null
}
module.exports={linked,read};

