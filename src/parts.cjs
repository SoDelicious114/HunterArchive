// 仅在内存中处理当前存档数据。参考 MandarinJuice、universal-save-editor 的长块校验算法。
const assert=require('node:assert/strict'), crypto=require('node:crypto'), zlib=require('node:zlib');
const {read,checksum32}=require('./read.cjs');
const u=x=>BigInt.asUintN(64,x);
const rol=(x,n)=>u((u(x)<<BigInt(n))|(u(x)>>BigInt(64-n)));
const k=0xB492B66FBE98F273n,m=0x9DDFEA08EB382D69n;
function h(a,b) {
 let x=u((a^b)*m);x=u((x^(x>>47n)^b)*m);
 return u((x^(x>>47n))*m);
}
function pair(seed,add,w,x,y,z){
 const a=u(seed+w),b=u(a+x+y);
 return [u(b+z),u(a+rol(b,20)+rol(a+z+add,43))];
}
function digest(bytes){
 const n=bytes.length;assert.ok(n>64);
 const w=i=>bytes.readBigUInt64LE(i),last=j=>w(n-j*8),len=BigInt(n);
 let a=h(u(last(6)+len),last(3));
 let [e,b]=pair(len,a,last(8),last(7),last(6),last(5));
 let [d,c]=pair(k+last(7)+last(2),last(5),last(4),last(3),last(2),last(1));
 let f=u(k*last(5)+w(0)),g=u(last(7)+last(2));
 for(let p=0;p+64<n;p+=64){
    let next=u(k*rol(e+f+g+w(p+8),27))^c;
    g=u(k*rol(b+g+w(p+48),22)+w(p+40)+e);
    f=u(k*rol(a+d,31));
    [e,b]=pair(k*b,d+next,w(p),w(p+8),w(p+16),w(p+24));
    [d,c]=pair(c+f,g+w(p+16),w(p+32),w(p+40),w(p+48),w(p+56));
    a=next;
 }
 return h(u(h(e,d)+u((g^(g>>47n))*k)+a),u(h(b,c)+f));
}
function unpack(raw,account){
 const parts=[];
 const plain=read(account,raw,parts),length=Number(raw.readBigUInt64LE(raw.length-12));
 assert.ok(parts.length>0&&parts.length<=128);
 let left=length;
 for(const part of parts){
    const n=Math.min(part.size,left);assert.ok(n>64);
    const got=digest(part.data.subarray(0,n)),stored=part.header.readBigUInt64LE(512);
    assert.equal(got,stored,'第 '+(parts.indexOf(part)+1)+' 段校验失败 '+[got,stored].map(x=>x.toString(16)));
    left-=n;
 }
 assert.equal(left,0);
 const packed=Buffer.concat(parts.map(o=>o.data)).subarray(0,length);
 assert.equal(Number(packed.readBigUInt64LE(0)),length-8);
 assert.equal(packed.readUInt32LE(8),1);
 return {plain,packed,parts,raw};
}
function repack(orig,packed) {
 const {raw,parts}=orig;
 assert.equal(packed.length>>>14,orig.packed.length>>>14);
 const target=Buffer.from(raw);
 let start=0;
 for(const {header, key, size,pos} of parts){
    const payload=packed.subarray(start,start+size);
    assert.ok(payload.length>64);
    // 保留原档分段头末尾8字节。它与资料中的剩余长度派生值并不相等，ree-save-editor 读取时也不作长度使用。
    const meta=Buffer.alloc(8);
    meta.writeBigUInt64LE(digest(payload),0);
    for(let i=0;i<8;i++)target[pos-16+i]^=header[512+i]^meta[i];
    const enc=crypto.createCipheriv('aes-128-ofb',key.subarray(0,16),key.subarray(16));
    Buffer.concat([enc.update(payload),enc.final()]).copy(target,pos);
    start+=payload.length;
 }
 assert.equal(start,packed.length);
 target.writeBigUInt64LE(BigInt(start),raw.length-12);
 target.writeUInt32LE(checksum32(target),raw.length-4);
 return target;
}
function compress(plain,level=5,memLevel=8){
 const zip=zlib.deflateRawSync(plain,{level,memLevel});
 const prefix=Buffer.alloc(24);
 prefix.writeBigUInt64LE(BigInt(zip.length+16),0);
 prefix.writeUInt32LE(1,8);prefix.writeUInt32LE(zip.length,12);
 prefix.writeBigUInt64LE(BigInt(plain.length),16);
 return Buffer.concat([prefix,zip]);
}
module.exports={digest,unpack,repack,compress};

