'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const supply = require('../src/supply.js');

function detect(ids) {
  const source = fs.readFileSync(path.join(__dirname, '../src/storage.cjs'), 'utf8');
  const directory = path.join('mock', 'Steam');
  const context = {
    module: {exports:{}},
    process: {env:{'ProgramFiles(x86)':'mock'}},
    require: name => {
      if (name==='node:path') return path;
      if (name==='node:fs') return {readdirSync:()=>ids,existsSync:()=>true};
      return {};
    }
  };
  vm.runInNewContext(source,context);
  return context.module.exports.detect();
}
test('不读取真实 Steam 目录，只在唯一命中时自动选择',()=>{
  assert.equal(detect([]),null);
  assert.equal(detect(['10001','10002']),null);
  assert.equal(detect(['10001','invalid']),path.join('mock','Steam','userdata','10001','2246340','remote','win64_save'));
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
