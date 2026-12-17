'use strict';
const presetKinds=['gear','bag','wheel'];
const presetText={gear:'装备预设',bag:'道具预设',wheel:'备用轮盘'};
const openPresetSlots=k=>db.presets.spare[k].filter(i=>!pending.has(k+':'+i)).sort((a,b)=>k==='wheel'?Number(a<8)-Number(b<8):0);
const presetNumber=(k,i)=>k==='wheel'?(i<8?'F'+(i+1):'备用 '+pad(i-7)):pad(i+1);
function emptyGearRow(i){
 return {i,name:'',parts:['主武器',...db.forge.parts,'护石','副武器'].map((kind,j)=>({kind,type:'',category:j===0||j===7?1:j===6?2:0,ref:-1,gems:[-1,-1,-1],name:'选择'+kind,holes:[0,0,0]}))}
}
function gearAt(i){return db.gear.find(x=>x.i===i)||(db.presets.spare.gear.includes(i)?emptyGearRow(i):null)}
function presetRows(k){
 const src=k==='gear'?[...db.gear,...db.presets.spare.gear.filter(i=>pending.has('gear:'+i)).map(emptyGearRow)].sort((a,b)=>a.i-b.i):k==='bag'?db.bags:db.wheels;
 return src.filter(x=>!db.presets.spare[k].includes(x.i)||pending.has(k+':'+x.i))
}
function pieceFor(id){
 if(id<=-2)return {i:id,key:Supply.keyFor(id),stones:[-1,-1,-1],planned:true};
 return db.forge.owned.find(x=>x.i===id)
}
function presetPart(p,ref){
 if(ref===p.ref)return p;
 const w=pieceFor(ref),t=w&&db.forge.out[w.key];
 if(!t)return {...p,ref:-1,name:'无法识别，请重选',holes:[0,0,0]};
 return {...p,ref,lost:false,name:t.name+(w.planned?' · 自动补齐':''),type:t.kind,category:t.cat===13?1:t.cat===0?0:2,holes:t.slots||(w.holes&&db.forge.plans.some(p=>p.holes===w.holes)?[1000,100,10].map(x=>Math.floor(w.holes/x)%10):[0,0,0]),weaponFirst:w.holes%10===1}
}
function displayParts(row,v){return row.parts.map((p,j)=>presetPart(p,v.refs[j]))}
function usableGear(v){
 if(!Array.isArray(v?.refs)||v.refs.length!==8||v.refs[0]===v.refs[7])return false;
 return v.refs.every((id,j)=>{
  const w=pieceFor(id),t=w&&db.forge.out[w.key];
  return t&&(j===0||j===7?t.cat===13:j===6?t.cat===21:t.cat===0&&t.b===j-1)
 })
}
function currentBag(){
 const a=db.presets.pouch;
 return a.length===25&&a.some(t=>t[0])&&a.every(([id,n])=>id===0?n===0:items.get(id)?.bag&&n>0&&n<=items.get(id).cap)?a:null
}
function presetSources(k){
 const sources=[];
 if(k==='gear'&&db.presets.worn&&usableGear(db.presets.worn)){
  const p=presetPart(emptyGearRow(-1).parts[0],db.presets.worn.refs[0]);
  sources.push({id:'worn',label:'当前穿戴 · '+p.name,seed:db.presets.worn,from:-1})
 }
 if(k==='bag'&&currentBag())sources.push({id:'pouch',label:'当前随身道具',seed:{items:currentBag()},from:-1});
 const blank={id:'blank',label:k==='gear'?'从空白开始，手动选择八件装备':'从空白开始',seed:k==='gear'?gearVal(emptyGearRow(-1)):{items:k==='bag'?Array.from({length:25},()=>[0,0]):Array(12).fill(-1)},from:-1};
 if(k==='gear')sources.push(blank);else sources.unshift(blank);
 for(const row of presetRows(k)){
  const v=G(k+':'+row.i,kindVal(k,row));
  if(!v.name?.trim()||k==='gear'&&!usableGear(v)||k==='wheel'&&(row.mixed||!v.items.some(i=>i>0)||v.items.some(i=>i!==-1&&!(i>=10000?db.craft.includes(i-10000):items.get(i)?.quick)))||k==='bag'&&(!v.items.some(t=>t[0])||v.items.some(([id,n])=>id&&(!items.get(id)?.bag||n<1||n>items.get(id).cap))))continue;
  sources.push({id:'copy'+row.i,label:'复制 '+presetNumber(k,row.i)+' · '+v.name,seed:v,from:v.from??row.origin??row.i})
 }
 return sources
}
function presetButton(){
 const n=openPresetSlots(view).length;
 return btn('scanHere','补缺','PackageOpen','btn','title="检查预设需要的库存和装备"')+btn('sortOpen','整理预设','ArrowRightLeft','btn','title="删除、移动、交换、插入和紧排空位"')+btn('newPreset',view==='wheel'?(openPresetSlots(view).some(i=>i<8)?'新建轮盘':'新建备用盘'):'新建'+presetText[view],'Plus','blue presetAdd','title="剩余 '+n+' 个空槽"')
}
function newPreset(copy=false){
 const k=view,free=openPresetSlots(k),sources=presetSources(k);
 if(!free.length)return toast('所有可用槽位已占满。请先在「整理预设」删除不需要的方案。');
 let selected=sources[0];
 if(copy){
  if(!draft?.key||!eqRecord(draft.v,G(draft.key,draft.raw)))throw Error('请先将本次编辑加入更改，再复制预设。');
  selected=sources.find(x=>x.id==='copy'+draft.i);
  if(!selected)throw Error('该预设含缺失装备或特殊指令，无法复制。')
 }
 draft={creating:k,sources};
 const explanation=k==='gear'?'可从当前穿戴、已有配装或空白开始。选择未持有的常规装备会自动补齐，当前穿戴不变。':k==='bag'?'可从空白、随身道具或已有组合开始。最多携带 25 格，弹药袋由游戏共用。':'优先选择备用盘，也可选择已清空的 F 槽。可设置 12 个快捷项或复制可编辑的轮盘。';
 modal('新建'+presetText[k],
 '<div class="presetIntro">'+glyph(group[k][1],k==='gear'?'#b77d27':k==='bag'?'#267bec':'#875ad6',22)+'<div><b>'+slotTitle(db.slot)+' · '+esc(displayName(0))+'</b><small>可用空槽 '+free.length+' 个　·　不会覆盖已有预设</small></div></div>'+
 '<label for="presetDest">保存到</label><select id="presetDest">'+free.map(i=>opt(i,presetNumber(k,i)+'　空槽',free[0])).join('')+'</select>'+
 '<label for="presetSeed">起始内容</label><select id="presetSeed">'+sources.map(x=>opt(x.id,x.label,selected.id)).join('')+'</select>'+
 '<label for="presetName">预设名称</label>'+input('presetName','text','','maxlength="'+(k==='wheel'?8:12)+'" autocomplete="off"')+rHint(explanation),buttons('startPreset','继续编辑'));
 presetDefaultName();$('#presetName').focus();$('#presetName').select()
}
function presetDefaultName(){
 const el=$('#presetName');
 if(!el||el.value&&el.value!==draft.defaultName)return;
 const k=draft.creating,i=+$('#presetDest').value;
 draft.defaultName=({gear:'新配装',bag:'新道具',wheel:'新轮盘'})[k]+(k==='wheel'&&i<8?'F'+(i+1):pad(k==='wheel'?i-7:i+1));
 el.value=draft.defaultName
}
function startPreset(){
 const k=draft.creating,i=+$('#presetDest').value,seed=draft.sources.find(x=>x.id===$('#presetSeed').value);
 if(k!==view||!seed||!openPresetSlots(k).includes(i))throw Error('目标空槽已变化，请重新选择。');
 const name=$('#presetName').value.trim();checkPresetName(name,k);
 const row=entry(k,i),raw=kindVal(k,row),v={...structuredClone(seed.seed),name,from:seed.from};
 draft={i,key:k+':'+i,row,raw,v,sel:0,fresh:true};
 showEditor();$('.sc').scrollTop=0
}
function checkPresetName(n,k){
 if(!n||/[<>\u0000-\u001f\u007f]/.test(n)||n.length>(k==='wheel'?8:12))throw Error('请填写有效的预设名称。');
 if(k==='wheel'&&n==='调合校准')throw Error('请换个名称，「调合校准」专用于配方识别。')
}
function presetFooter(mixed){
 if(mixed)return btn('dismiss','关闭');
 const v=draft.v,newRow=Object.hasOwn(v,'from'),copy=!draft.fresh&&openPresetSlots(view).length>0&&(newRow||!!draft.row.name);
 const remain=view==='gear'&&newRow?v.refs.filter(n=>n===-1).length:0;
 return (!draft.fresh&&!isLocked(view,draft.i)?btn('sortOpen:'+draft.i,'移动 / 删除','ArrowRightLeft','link'):'')+(copy?btn('copyPreset','复制到空槽','Copy','link'):'')+'<div class="grow"></div>'+(remain?'<small>还需选择 '+remain+' 件装备</small>':'')+buttons('stagepreset')
}
function focusCreated(i){
 query='';filter='全部';mode='';page=0;
 const at=matches().findIndex(x=>x.i===i);if(at>=0)page=Math.floor(at/limit);
 draw();
 const card=$('#results [data-a="edit:'+i+'"]');
 if(card){card.scrollIntoView({block:'center'});card.focus({preventScroll:true})}
}

