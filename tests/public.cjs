'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const {HunterFinder}=require('../src/finder.cjs');
const supply = require('../src/supply.js');

function sandbox(t){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hunter-finder-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const base=path.join(tmp,'Steam'),rows=new Map();
 function put(id,indices,root=base){
  const dir=path.join(root,'userdata',id,'2246340','remote','win64_save');
  fs.mkdirSync(dir,{recursive:true});
  for(const file of ['data001Slot.bin','data00-1.bin'])fs.writeFileSync(path.join(dir,file),'fixture');
  rows.set(dir,{hash:'h'+id,time:100,slots:indices.map(i=>({i,name:'同名猎人',cat:'随从',rank:30+i}))});
  return dir;
 }
 const finder=new HunterFinder(tmp,{roots:()=>[base,base.toUpperCase()],create:dir=>({
  dir,preview(){if(rows.get(dir).fail)throw Error('bad');return rows.get(dir)},
  load(slot){return {source:dir,slot:rows.get(dir).fallback??slot,hash:rows.get(dir).hash}}
 })});
 return {put,finder,base,rows,tmp};
}
test('默认检索所有账号和槽位，只自动进入唯一目录的唯一角色',t=>{
 const {put,finder,base}=sandbox(t);
 const none=finder.scan();assert.equal(none.single,null);
 assert.deepEqual(none.hints,[path.join(base,'userdata','<Steam 数字账号>','2246340','remote','win64_save')]);
 put('invalid',[0]);put('0',[0]);put('4294967296',[0]);
 const a=put('10001',[2]);const one=finder.scan();
 assert.equal(one.groups.length,1);assert.equal(one.single.slot,2);
 assert.equal(finder.select(one.single).data.source,a);
 put('10001',[0,2]);assert.equal(finder.scan().single,null);
 const b=put('10002',[1]);const two=finder.scan();
 assert.equal(two.single,null);assert.equal(two.groups.length,2);
 assert.deepEqual(two.groups.map(g=>g.slots.map(s=>s.i)),[[0,2],[1]]);
 assert.equal(finder.select({id:two.groups[1].id,slot:1}).data.source,b);
 assert.equal(two.groups[0].account,'10001');
 assert.equal(two.groups[1].dir,b);
});
test('无效目录不影响正常账号，路径提示与手动加入目录均保留',t=>{
 const {put,finder,tmp,rows}=sandbox(t);
 const bad=put('99999',[0]);rows.get(bad).fail=true;
 const empty=put('77777',[]),missing=put('10101',[0]);
 fs.unlinkSync(path.join(missing,'data00-1.bin'));
 const manual=put('10101',[2],path.join(tmp,'Steam & 自定义'));
 const x=finder.scan(manual);
 assert.equal(x.groups.length,4);
 assert.match(x.groups.find(g=>g.dir===bad).issue,/读取失败/);
 assert.match(x.groups.find(g=>g.dir===empty).issue,/均为空/);
 const m=x.groups.find(g=>g.dir===missing);assert.match(m.issue,/data00-1/);
 assert.throws(()=>finder.select({id:m.id,slot:0}),/有效角色/);
 assert.equal(finder.select(x.single).data.source,manual);
 assert.equal(finder.scan().groups.length,4);
});
test('过期目录、伪造路径、空槽、文件变化与回退到其他槽位均不可切换',t=>{
 const {put,finder,rows}=sandbox(t);
 const a=put('10001',[1]);const old=finder.scan().single;
 const cur=finder.scan().single;
 assert.throws(()=>finder.select(old),/重新检索/);
 assert.throws(()=>finder.select({id:a,slot:1}),/重新检索/);
 assert.throws(()=>finder.select({id:cur.id,slot:2}),/有效角色/);
 rows.get(a).fallback=0;assert.throws(()=>finder.select(cur),/已变化/);
 rows.get(a).fallback=1;rows.get(a).hash='new';assert.throws(()=>finder.select(cur),/已变化/);
});
function fixture(){
  return {
    forge:{owned:[],free:[],out:[]},
    items:[{id:2,ok:true,q:1,held:2,cap:10},{id:3,ok:false,q:0,held:0,cap:1}],
    gear:[],gems:[],bags:[{items:[[2,5]]},{items:[[2,7]]}],wheels:[{items:[2,3]}],recipes:[],craft:[],
    presets:{order:{gear:[],bag:[0,1],wheel:[0]},locks:{gear:[],bag:[],wheel:[]}}
  };
}
test('跨套取最高需求，扣除随身和库存，固定物品不会增发',()=>{
  assert.equal(supply.plan(fixture(),{'refill:1':true}).changes['item:2'],5);
  const p = supply.plan(fixture(),{'refill:1':true,'refill:2':true});
  assert.equal(p.changes['item:2'],8);
  assert.equal(p.changes['item:3'],undefined);
});
test('清除方案只释放槽位，不产生库存需求',()=>{
  const p=supply.plan(fixture(),{'layout:1':{order:[0,-1],removed:[1]}});
  assert.deepEqual(p.lines,[]);
});
test('手工降低库存与预设冲突时提示确认',()=>{
  assert.throws(()=>supply.plan(fixture(),{'refill:1':true,'item:2':1}),/低于预设需求/);
});
