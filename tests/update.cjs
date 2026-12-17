'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {store,verify,compare,valid}=require('../src/update-store.cjs');
const {allowed,inspect,controller}=require('../src/update.cjs');
const {bundle}=require('../tools/release.cjs');
const {privateKey,publicKey}=crypto.generateKeyPairSync('ed25519');
function setup(t,version='1.7.0'){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hunter-update-test-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const app=path.join(dir,'app');fs.mkdirSync(app);
 for(const n of ['desktop.cjs','ui.js','preload.cjs','index.html'])fs.writeFileSync(path.join(app,n),'test');
 fs.writeFileSync(path.join(app,'package.json'),JSON.stringify({name:'hunter-archive',main:'main.cjs',version}));
 const bytes=bundle(app,privateKey);
 const name='HunterArchive-'+version+'.hau',asset={name,state:'uploaded',size:bytes.length,digest:'sha256:'+crypto.createHash('sha256').update(bytes).digest('hex'),browser_download_url:'https://github.com/SoDelicious114/HunterArchive/releases/download/v'+version+'/'+name};
 const info={tag_name:'v'+version,prerelease:false,draft:false,assets:[asset],body:'升级'};
 const cache=store(path.join(dir,'versions'),'1.6.1',publicKey);
 return {dir,asset,app,cache,bytes,info}
}
test('严格比较三个版本号字段，拒绝预览渠道与非 HTTPS 请求',()=>{
 assert(compare('1.10.0','1.9.9')>0);
 for(const v of ['1.6','1.7.0-rc1','../1.6.1','01.2.3','v1.6.2'])assert(!valid(v));
 for(const u of ['http://github.com','https://attacker.github.com','https://github.com:9000','https://evil@github.com'])assert(!allowed(u));
 assert(allowed('https://release-assets.githubusercontent.com'));
 assert.throws(()=>inspect({tag_name:'v1.9.0',prerelease:true,draft:false},'1.6.1'))
});
test('只接受固定仓库的正式版，缺附件时仅提供完整包',t=>{
 const {info,asset}=setup(t);
 assert(inspect(info,'1.6.1').ready);
 assert(!inspect(info,'1.7.0').available);
 assert(!inspect(info,'1.8.0').available);
 asset.browser_download_url=asset.browser_download_url.replace('HunterArchive/','fork/');
 assert(!inspect(info,'1.6.1').ready);
 info.draft=true;assert.throws(()=>inspect(info,'1.6.1'))
});
test('下载、摘要、签名、待启动、确认、篡改回退',async t=>{
 const {info,cache,bytes}=setup(t);
 const updater=controller('1.6.1',cache,async url=>url.includes('api.github.com')?Buffer.from(JSON.stringify(info)):bytes);
 assert((await updater.checkRelease()).available);
 await assert.rejects(updater.prepare('2.0.0',()=>{}));
 await updater.prepare('1.7.0',()=>{});
 const next=cache.select();assert.equal(next.trial,true);assert.equal(next.version,'1.7.0');
 next.confirm();assert.equal(cache.select().version,'1.7.0');
 fs.writeFileSync(path.join(next.dir,'desktop.cjs'),'tamper');assert.equal(cache.select().version,'1.6.1')
});
test('验签失败、版本替换、已安装版本和目录穿越均被拒绝',t=>{
 const {app,bytes,cache}=setup(t);
 assert.throws(()=>verify(bytes,'1.7.0'));
 assert.throws(()=>verify(bytes,'1.7.1',publicKey));
 assert.throws(()=>cache.install(bytes,'1.7.0','1.8.0'));
 const bad=Buffer.from(bytes);bad[190]^=1;assert.throws(()=>cache.install(bad,'1.7.0','1.6.1'));
 const manifest=JSON.parse(bytes.subarray(64));
 manifest.files.push(['../outside.cjs','']);
 const content=Buffer.from(JSON.stringify(manifest));
 assert.throws(()=>cache.install(Buffer.concat([crypto.sign(null,content,privateKey),content]),'1.7.0','1.6.1'));
 assert.equal(cache.select().version,'1.6.1')
});
test('网络返回损坏文件和取消下载均不激活更新',async t=>{
 const {info,cache,bytes}=setup(t);
 const service=controller('1.6.1',cache,async url=>url.includes('api.github.com')?Buffer.from(JSON.stringify(info)):bytes.subarray(3));
 await service.checkRelease();await assert.rejects(service.prepare('1.7.0',()=>{}),/不完整/);
 assert.equal(cache.select().version,'1.6.1');
 const cancel=controller('1.6.1',cache,async url=>{
  if(url.includes('api.github.com'))return Buffer.from(JSON.stringify(info));
  cancel.cancel();return bytes
 });
 await cancel.checkRelease();await assert.rejects(cancel.prepare('1.7.0',()=>{}),/取消/);
 assert.equal(cache.select().version,'1.6.1')
});
test('试运行未确认仍回退上版，恢复随附版本保留已下载文件',t=>{
 const {cache,bytes}=setup(t),next=setup(t,'1.8.0');
 cache.install(bytes,'1.7.0','1.6.1');
 cache.select().confirm();cache.install(next.bytes,'1.8.0','1.7.0');
 assert.equal(cache.select().version,'1.8.0');
 const stable=cache.select();assert.equal(stable.version,'1.7.0');
 cache.reset();assert.equal(cache.select().version,'1.6.1');assert(fs.existsSync(stable.dir))
});


test('已回退的版本再次安装时逐字匹配已签名缓存',t=>{
 const {cache,app,bytes}=setup(t);
 cache.install(bytes,'1.7.0','1.6.1');
 cache.select();cache.reset();
 fs.writeFileSync(path.join(app,'ui.js'),'verified-content');
 const replacement=bundle(app,privateKey);
 cache.install(replacement,'1.7.0','1.6.1');
 const chosen=cache.select();
 assert.equal(fs.readFileSync(path.join(chosen.dir,'ui.js'),'utf8'),'verified-content')
});
