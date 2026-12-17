'use strict';
// 仅供发布者使用，私钥通过当前 Windows 用户的 DPAPI 加密，不能随源码和成品分发。
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),src=path.join(root,'src'),pub=path.join(src,'release-key.json');
function protectedBytes(data,decode){
 const op=decode?'Unprotect':'Protect';
 const script="$ErrorActionPreference='Stop';Add-Type -AssemblyName System.Security;"+
  "$b=[Convert]::FromBase64String([Console]::In.ReadToEnd());"+
  "[Console]::Write([Convert]::ToBase64String([System.Security.Cryptography.ProtectedData]::"+op+"($b,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser)))";
 const p=cp.spawnSync(path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),['-NoProfile','-NonInteractive','-Command',script],{input:data.toString('base64'),encoding:'utf8',windowsHide:true});
 if(p.status!==0||!p.stdout)throw Error('Windows 当前用户无法操作此发布密钥。');
 return Buffer.from(p.stdout,'base64')
}
function bundle(dir,key){
 const files=fs.readdirSync(dir).sort().map(name=>[name,fs.readFileSync(path.join(dir,name)).toString('base64')]);
 const version=JSON.parse(fs.readFileSync(path.join(dir,'package.json'),'utf8')).version;
 const payload=Buffer.from(JSON.stringify({app:'HunterArchive',format:1,runtime:'43.3.0',version,files}));
 return Buffer.concat([crypto.sign(null,payload,key),payload])
}
module.exports={bundle};
if(require.main===module){
 const [action,file]=process.argv.slice(2);
 if(!file||!['init','sign'].includes(action))throw Error('node tools/release.cjs init|sign <仓库以外的密钥路径>');
 const keyFile=path.resolve(file);
 assert(!keyFile.toLowerCase().startsWith(root.toLowerCase()+path.sep));
 if(action==='init'){
  assert(!fs.existsSync(keyFile)&&!fs.existsSync(pub),'已有签名密钥，停止初始化');
  const {publicKey,privateKey}=crypto.generateKeyPairSync('ed25519');
  fs.writeFileSync(keyFile,protectedBytes(privateKey.export({type:'pkcs8',format:'der'}),false),{flag:'wx'});
  fs.writeFileSync(pub,JSON.stringify(publicKey.export({format:'jwk'}))+'\n',{flag:'wx'});
  console.log('已创建 Windows 当前用户加密的发布密钥和公开验签密钥。')
 }else{
  const key=crypto.createPrivateKey({key:protectedBytes(fs.readFileSync(keyFile),true),type:'pkcs8',format:'der'});
  assert.deepEqual(crypto.createPublicKey(key).export({format:'jwk'}),require(pub));
  const v=require('../src/package.json').version,dist=path.join(root,'dist'),archive=path.join(dist,'HunterArchive-'+v+'-Windows-x64.zip');
  const asset=path.join(dist,'HunterArchive-'+v+'.hau'),dir=path.join(dist,'猎人档案-'+v,'resources','app');
  const data=bundle(dir,key);
  require('../src/update-store.cjs').verify(data,v);
  fs.writeFileSync(asset,data);
  const sums=[archive,asset].map(f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')+'  '+path.basename(f)).join('\n')+'\n';
  fs.writeFileSync(path.join(dist,'SHA256SUMS-'+v+'.txt'),sums);
  console.log(sums)
 }
}
