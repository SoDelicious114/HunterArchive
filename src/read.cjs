// 只读本账号的《荒野》存档。根据公开格式 Lucasifium/universal-save-editor
// 1fe0d990 src/fmt/mandarin.rs 和 mi5hmash/MandarinJuice 实现。所有内容只留在内存。
const fs = require('node:fs'), path=require('node:path'), crypto=require('node:crypto'), zlib=require('node:zlib'), assert=require('node:assert/strict');
const as64 = x=> BigInt.asUintN(64,x);
const little = b=>BigInt('0x'+Buffer.from(b).reverse().toString('hex'));
const modulo=little(Buffer.from("8ztvuXKgtyUV5Fw5GCnhgq2Km9wKZNNETXnIEKuGNxc=",'base64'));
function checksum32(d){
  const rol=(v,b)=>(v<<b)|(v>>>(32-b));
  let m=-1;
  for(let i=0;i<d.length-4;i+=4) {
    const k=Math.imul(rol(Math.imul(d.readInt32LE(i),0xcc9e2d51),15),0x1b873593);
    m=(Math.imul(rol(m^k,13),5)+0xe6546b64)|0;
  }
  m^=d.length-4;m=Math.imul(m^(m>>>16),0x85ebca6b);m=Math.imul(m^(m>>>13),0xc2b2ae35);
  return (m^(m>>>16))>>>0;
}
function verify(d){return checksum32(d)===d.readUInt32LE(d.length-4)}
function read(account,d,capture=null) {
  assert.ok(Buffer.isBuffer(d)&&Number.isSafeInteger(account)&&account>0&&account<=0xffffffff);
  const user=as64(~(0x0110000100000000n|BigInt(account)));
  assert.equal(d.toString('ascii',0,4),'DSSS');
  assert.equal(d.readUInt32LE(8),24);
  assert.ok(verify(d),'文件末尾校验不符');
  let state=8806390302218022125n;
  function next(){
    let v=as64(state+0x9e3779b97f4a7c15n);
    v=as64((v^(v>>30n))*0xbf58476d1ce4e5b9n);
    v=as64((v^(v>>27n))*0x94d049bb133111ebn);
    return state=v^(v>>31n);
  }
  const length=Number(d.readBigUInt64LE(d.length-12));assert.ok(length>0&&length<d.length);
  const lengths=[];
  for(let i=0,left=length;i<=Math.floor(length/16384);i++,next()){
    if(left>0){const bytes=16384*(1+Number(state&7n));lengths.push(bytes);left-=bytes;}
  }
  assert.equal(lengths.reduce((a,b)=>a+b+528,156),d.length);
  state=as64(state+user);
  let p=16;
  const blocks=lengths.map(size=>{
    for(let i=0;i<16;i++) next();
    const header=Buffer.from(d.subarray(p,p+528)).map(b=>b^Number(next()&255n));
    const key=Buffer.alloc(32);
    for(let i=0;i<512;i+=128) {
      let a=little(header.subarray(i,i+64)),factor=1n;
      for(let n=user;n>0n;n>>=1n){
        if(n&1n)factor=(factor*a)%modulo;
        a=(a*a)%modulo;
      }
      const v=little(header.subarray(i+64,i+128));
      assert.ok(factor>0n && v%factor===0n,'槽位文件与本机账号不符');
      key.writeBigUInt64LE(v/factor,i/16);
    }
    const reader=crypto.createDecipheriv('aes-128-ofb', key.subarray(0,16),key.subarray(16));
    p+=528;
    const data=reader.update(d.subarray(p,p+size));
    if(capture)capture.push({pos:p,key,header,data,size});
    p+=size;
    return data;
  });
  const packed=Buffer.concat(blocks).subarray(0,length);
  assert.equal(packed.readUInt32LE(12),packed.length-24);
  const result=zlib.inflateRawSync(packed.subarray(24),{maxOutputLength:67108864});
  assert.equal(BigInt(result.length),packed.readBigUInt64LE(16));
  return result;
}
module.exports={read,checksum32};

