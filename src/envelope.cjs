'use strict';
// Steam《荒野》可变分段封装，按 MandarinJuice / universal-save-editor 的公开格式。
// 只用本次明确给出的目标账号。保留其文件头及尾部元数据。
const {createCipheriv}=require('node:crypto'),{checksum32}=require('./read.cjs'),{digest,compress}=require('./parts.cjs');
const u=x=>BigInt.asUintN(64,x);
function step(s){
 let v=u(s+0x9e3779b97f4a7c15n);
 v=u((v^(v>>30n))*0xbf58476d1ce4e5b9n);
 v=u((v^(v>>27n))*0x94d049bb133111ebn);
 return v^(v>>31n)
}
const le=txt=>BigInt('0x'+Buffer.from(txt,'base64').reverse().toString('hex'));
const p=le('8ztvuXKgtyUV5Fw5GCnhgq2Km9wKZNNETXnIEKuGNxc='),q=le('+Z23XDnQ25IKcq4cjJRwwVbFTW4FsmmipjxkiFXDmws='),g=le('5m9USvzOaMXvB7mgeyd1hTRKHbYTdugx9zufvV9E9xU=');
function power(x,n){let v=1n;while(n){if(n&1n)v=v*x%p;x=x*x%p;n>>=1n}return v}
function write64(b,at,v){for(let j=0;j<8;j++){b.writeBigUInt64LE(u(v),at+j*8);v>>=64n}}
function seal(raw,account,packed){
 if(!Number.isSafeInteger(account)||account<1||account>0xffffffff||packed.length>3000000)throw Error('账号或封装长度不符合要求。');
 const user=u(~(0x0110000100000000n|BigInt(account))),a=power(g,20n),b=power(power(g,user%q),20n);
 let state=8806390302218022125n,left=packed.length;const sizes=[];
 for(let i=0;i<=packed.length>>>14;i++){
  if(left>0){const size=(1+Number(state&7n))*16384;sizes.push(size);left-=size}
  state=step(state)
 }
 state=u(state+user);let start=0;const parts=[raw.subarray(0,16)];
 for(const size of sizes){
  const key=Buffer.alloc(32),hdr=Buffer.alloc(528);
  for(let i=0;i<16;i++){state=step(state);key[i]=Number(state&255n);key[i+16]=Number((state>>8n)&255n)}
  for(let i=0;i<4;i++){write64(hdr,i*128,a);write64(hdr,i*128+64,b*key.readBigUInt64LE(i*8))}
  const chunk=packed.subarray(start,start+size);if(chunk.length<=64)return null;
  hdr.writeBigUInt64LE(digest(chunk),512);hdr.writeBigUInt64LE(step(BigInt(packed.length-start)),520);
  for(let j=0;j<hdr.length;j++){state=step(state);hdr[j]^=Number(state&255n)}
  const data=Buffer.alloc(size);chunk.copy(data);
  const enc=createCipheriv('aes-128-ofb',key.subarray(0,16),key.subarray(16));
  parts.push(hdr,enc.update(data),enc.final());start+=chunk.length
 }
 const file=Buffer.concat([...parts,raw.subarray(-140)]);file.writeBigUInt64LE(BigInt(start),file.length-12);
 file.writeUInt32LE(checksum32(file),file.length-4);return file
}
function resize(input,d){
 for(const [l,m] of [[5,8],[4,6],[6,8],[4,3]]){
  const candidate=seal(d.o.raw,d.account,compress(input,l,m));
  if(candidate)return candidate
 }
 throw Error('无法把该角色封装到有效的数据分段。')
}
module.exports={seal,resize};

