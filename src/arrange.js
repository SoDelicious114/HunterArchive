'use strict';
let layoutBase,moveDrag=null;
const layoutKey=k=>'layout:'+presetKinds.indexOf(k);
const arrangement=k=>pending.get(layoutKey(k))?.value.order||layoutBase.presets.order[k];
const editList=()=>Object.fromEntries([...pending].map(([key,p])=>[key,p.value]));
const isLocked=(k,i)=>layoutBase.presets.locks[k].includes(i);
const presetDirty=(k,key)=>key===layoutKey(k)||key==='refill:'+presetKinds.indexOf(k);
function startLayout(){
 layoutBase={...db,presets:{...db.presets},forge:{...db.forge},byType:{gear:[],wheel:db.wheels,bag:db.bags}};
 for(const x of db.gear)layoutBase.byType.gear[x.i]=x
}
function projectLayout(){
 const spare={};
 for(const k of presetKinds){
  const ids=arrangement(k),base=layoutBase.byType[k];
  spare[k]=ids.flatMap((n,i)=>n<0?[i]:[]);
  const rows=ids.map((n,i)=>n>=0?(base[n]?{...base[n],i,origin:n}:null):k==='gear'?null:k==='bag'?{i,name:'',items:Array.from({length:25},()=>[0,0])}:{i,name:'',icon:0,mixed:false,items:Array(12).fill(-1)});
  if(k==='gear')db.gear=rows.filter(Boolean);else if(k==='bag')db.bags=rows;else db.wheels=rows
 }
 db.presets.spare=spare;
 const links=new Map();
 for(const row of presetRows('gear')){
  for(const id of new Set(G('gear:'+row.i,gearVal(row)).refs)){
   if(!links.has(id))links.set(id,[]);
   links.get(id).push(row.i+1)
  }
 }
 db.forge.owned=layoutBase.forge.owned.map(w=>({...w,refs:links.get(w.i)||[]}))
}
function rowOrder(k){
 return arrangement(k).map((src,i)=>({src,edit:pending.get(k+':'+i)}))
}
const hasSet=r=>r.src>=0||!!r.edit;
const orderName=(k,r)=>r.edit?.value.name??layoutBase.byType[k][r.src]?.name??'空槽';
function stageOrder(k,list){
 const original=layoutBase.presets.order[k],order=list.map(r=>r.src),key=layoutKey(k);
 const removed=original.filter(id=>id>=0&&!order.includes(id)),details=[];
 const cached={...pending.get(key)?.cached};
 for(const r of rowOrder(k))if(removed.includes(r.src)&&r.edit)cached[r.src]=r.edit;
 for(const id of removed)details.push('删除 '+presetNumber(k,id)+' · '+layoutBase.byType[k][id].name);
 order.forEach((id,i)=>{
  if(id>=0&&i!==id)details.push(presetNumber(k,id)+' → '+presetNumber(k,i)+'　'+orderName(k,list[i]));
  pending.delete(k+':'+i)
 });
 if(!details.length)pending.delete(key);
 else pending.set(key,{value:{order,removed},cached,name:group[k][0]+' · 整理',desc:'移动 '+(details.length-removed.length)+' 项，删除 '+removed.length+' 项',details});
 list.forEach(({edit},i)=>{
  if(edit)pending.set(k+':'+i,{...edit,name:(Object.hasOwn(edit.value,'from')?'新建':'')+group[k][0]+' '+presetNumber(k,i)+' · '+edit.value.name})
 });
 projectLayout()
}
function undoOrder(k){
 const old=rowOrder(k),base=layoutBase.presets.order[k],cached=pending.get(layoutKey(k)).cached;
 const restored=base.map(src=>({src,edit:src<0?null:old.find(x=>x.src===src)?.edit??cached[src]}));
 // 先保留未冲突的新建目标，其他新建项移回可用空槽。
 const rest=[];
 old.forEach((r,i)=>{
  if(!r.edit||r.src>=0)return;
  if(base[i]<0)restored[i]=r;else rest.push(r)
 });
 for(const r of rest){
  const i=restored.findIndex(x=>!hasSet(x));
  if(i<0)throw Error('原槽已被新预设占用，请先撤销一项新建。');
  restored[i]=r
 }
 stageOrder(k,restored)
}
function beginOrder(i){
 if(draft?.v&&!eqRecord(draft.v,G(draft.key,draft.raw)))throw Error('请先将编辑加入更改。');
 const k=view,list=rowOrder(k);
 const at=Number.isInteger(i)?i:list.findIndex((r,j)=>hasSet(r)&&!isLocked(k,j));
 draft={k,list,at,history:[]};
 renderOrder()
}
const zone=(k,i)=>k==='wheel'&&i<8?0:1;
function renderOrder(){
 const {k,at,list,history,confirm}=draft;
 const occupied=at>=0&&hasSet(list[at]),dest=list.map((_,j)=>j).filter(j=>j!==at&&!isLocked(k,j));
 const num=i=>presetNumber(k,i),label=i=>esc(orderName(k,list[i])),avail=dest.find(i=>!hasSet(list[i])&&zone(k,at)===zone(k,i))??dest.find(i=>!hasSet(list[i]))??dest[0];
 const action=confirm?'<div class="deleteAsk"><b>删除 '+num(at)+' · '+label(at)+'？</b><small>只清除此预设，保留所有装备和库存。</small>'+btn('sortCancel','返回')+btn('sortDelete','确认删除','Trash2','red')+'</div>':
 occupied?'<div class="orderFocus"><b class="ell">'+num(at)+'　'+label(at)+'</b>'+btn('sortUp','上移','ArrowUp','light')+btn('sortDown','下移','ArrowDown','light')+btn('sortAsk','删除','Trash2','red')+'</div>'+
 '<div class="orderTo"><small>目标槽位</small><select id="sortTarget" aria-label="目标槽位">'+dest.map(i=>opt(i,num(i)+'　'+orderName(k,list[i]),avail)).join('')+'</select>'+btn('sortMove','移到空槽')+btn('sortSwap','交换')+btn('sortInsert','插入')+'</div>':'<p>没有可整理的预设。可以先返回列表新建。</p>';
 const cards=list.map((r,i)=>{
  const lock=isLocked(k,i),has=hasSet(r);
  return '<button class="orderRow '+(i===at?'chosen ':'')+(!has?'vacant ':'')+(lock?'protected':'')+'" data-a="sortSelect:'+i+'" data-order="'+i+'" draggable="'+(has&&!lock)+'" '+(lock?'disabled':'')+'><span>'+num(i)+'</span><b class="ell">'+label(i)+'</b><small>'+(lock?'已保护':!has?'移到这里':r.src<0?'新建':r.src!==i?'原 '+num(r.src):'')+'</small></button>'
 }).join('');
 const desc=k==='wheel'?'当前盘与备用盘可跨区交换或移动。删除当前盘会留空该 F 槽，交流与校准盘固定。':'拖动可插入排序，点空槽可直接移动。紧排保留先后顺序并消除空位。';
 modal('整理'+group[k][0],'<div class="sortPanel">'+action+'<small>'+desc+'</small><div class="orderGrid">'+cards+'</div></div>',
  btn('sortUndo','撤销上一步','Undo2','link',history.length&&!confirm?'':'disabled')+btn('sortPack','紧排空位','','light',confirm?'disabled':'')+'<div class="grow"></div><small>已用 '+list.filter(hasSet).length+' / '+list.length+'</small>'+btn('dismiss','取消')+btn('sortApply','加入更改','','blue',confirm?'disabled':''),true);
 const el=$('#sortTarget');
 if(el){el.onchange=orderOptions;orderOptions()}
 $('.orderRow.chosen')?.scrollIntoView({block:'nearest'})
}
function orderOptions(){
 const {list,at,k}=draft,i=+$('#sortTarget').value;
 const ok=!!list[i]&&i!==at;
 $('[data-a="sortMove"]').disabled=!ok||hasSet(list[i]);
 $('[data-a="sortSwap"]').disabled=!ok||!hasSet(list[i]);
 $('[data-a="sortInsert"]').disabled=!ok||zone(k,i)!==zone(k,at);
 for(const [act,n] of [['sortUp',-1],['sortDown',1]])$('[data-a="'+act+'"]').disabled=stepOrder(n)<0
}
function stepOrder(n){
 const {list,at,k}=draft;
 for(let i=at+n;list[i]&&zone(k,i)===zone(k,at);i+=n)if(!isLocked(k,i))return i;
 return -1
}
function sortAction(key,i){
 if(key==='sortOpen')return beginOrder(i);
 const {k,list,at,history,confirm}=draft;
 if(key==='sortCancel'){draft.confirm=false;return renderOrder()}
 if(confirm&&key!=='sortDelete')return;
 if(key==='sortApply'){
  stageOrder(k,list);dismiss();sync();
  if(at>=0)focusCreated(at);else draw();
  return toast('整理已加入预览，保存后生效。')
 }
 if(key==='sortUndo'){
  const prev=history.pop();if(prev)Object.assign(draft,prev);
  return renderOrder()
 }
 if(key==='sortAsk'){draft.confirm=true;return renderOrder()}
 if(key==='sortSelect'){
  if(isLocked(k,i))return;
  if(hasSet(list[i])){draft.at=i;return renderOrder()}
  key='sortMove'
 }
 const next=list.slice();
 let target=at;
 if(key==='sortPack'){
  for(const group of [0,1]){
   const ids=list.map((r,i)=>i).filter(i=>zone(k,i)===group&&!isLocked(k,i));
   const sorted=ids.map(i=>list[i]).sort((a,b)=>Number(hasSet(b))-Number(hasSet(a)));
   ids.forEach((n,j)=>next[n]=sorted[j])
  }
  target=next.indexOf(list[at])
 }else{
  if(at<0||isLocked(k,at)||!hasSet(list[at]))return;
  if(key==='sortDelete'){
   if(!confirm)return;
   next[at]={src:-1};draft.confirm=false;
   target=next.findIndex((r,j)=>j>at&&hasSet(r)&&!isLocked(k,j));
   if(target<0)target=next.findLastIndex((r,j)=>hasSet(r)&&!isLocked(k,j))
  }else{
   target=key==='sortUp'?stepOrder(-1):key==='sortDown'?stepOrder(1):Number.isInteger(i)?i:+$('#sortTarget').value;
   if(!list[target]||target===at||isLocked(k,target))return;
   if(key==='sortInsert'){
    if(zone(k,at)!==zone(k,target))throw Error('跨区请用交换或移动。');
    const ids=list.map((_,j)=>j).filter(j=>!isLocked(k,j)&&zone(k,j)===zone(k,at)),seq=ids.map(j=>list[j]);
    seq.splice(ids.indexOf(at),1);seq.splice(ids.indexOf(target),0,list[at]);ids.forEach((j,n)=>next[j]=seq[n])
   }else{
    if(key==='sortMove'&&hasSet(list[target]))throw Error('该槽已有内容，请用交换或插入。');
    [next[at],next[target]]=[list[target],list[at]]
   }
  }
 }
 if(next.some((r,j)=>r!==list[j]))history.push({list,at});
 Object.assign(draft,{list:next,at:target});renderOrder()
}
document.addEventListener('dragstart',e=>{
 const el=e.target.closest('.orderRow[draggable=true]');
 if(el&&!draft.confirm){moveDrag=+el.dataset.order;e.dataTransfer.setData('text/plain',String(moveDrag));e.dataTransfer.effectAllowed='move'}
});
document.addEventListener('dragover',e=>{
 if(moveDrag==null)return;
 const el=e.target.closest('.orderRow:not(.protected)');
 if(el){e.preventDefault();$('.orderRow.drop')?.classList.remove('drop');el.classList.add('drop')}
});
document.addEventListener('dragend',()=>{moveDrag=null;$('.orderRow.drop')?.classList.remove('drop')});
document.addEventListener('drop',e=>{
 const el=e.target.closest('.orderRow:not(.protected)');
 if(!el||moveDrag==null)return;
 e.preventDefault();const i=+el.dataset.order;draft.at=moveDrag;moveDrag=null;
 sortAction(hasSet(draft.list[i])?zone(draft.k,i)===zone(draft.k,draft.at)?'sortInsert':'sortSwap':'sortMove',i)
});
function supplyList(plan){
 const rows=plan.lines.map(t=>'<div>'+esc(t)+'</div>').join('')||'<div>可补充的物品均已满足需求。</div>';
 return '<div class="supply"><b>自动补齐 · '+plan.lines.length+' 项</b>'+rows+plan.skipped.map(s=>'<small>已跳过　'+esc(s)+'</small>').join('')+'</div>'
}
function supplyScope(changes,n){
 return Object.fromEntries(Object.entries(changes).filter(([key])=>{
  const [k,i]=key.split(':');
  return !presetKinds.includes(k)&&!['layout','refill'].includes(k)||k===presetKinds[n]||(['layout','refill'].includes(k)&&+i===n)
 }))
}
function scanSupply(all=false){
 const changes=editList(),keys=all?[0,1,2]:[presetKinds.indexOf(view)];
 keys.forEach(n=>changes['refill:'+n]=true);
 const plan=Supply.plan(layoutBase,all?changes:supplyScope(changes,keys[0]));
 modal('检查预设缺口','<div class="tabs">'+btn('scanHere','仅'+group[view][0],'',all?'':'sel')+btn('scanAll','全部三类','',all?'sel':'')+'</div><p>含待保存的更改。按单套最高需求计算，轮盘道具、弹药与调合材料补到一次携带上限。保留已有库存和其他装备的镶嵌。</p>'+supplyList(plan),
 btn('dismiss','关闭')+(plan.lines.length?btn('scanAdd:'+Number(all),'加入更改','','blue'):''),true)
}
function stageScan(all){
 for(const n of all?[0,1,2]:[presetKinds.indexOf(view)]){
  const changes=supplyScope(editList(),n);changes['refill:'+n]=true;
  if(Supply.plan(layoutBase,changes).lines.length)stage('refill:'+n,false,true,group[presetKinds[n]][0]+' · 补缺','检查该类全部预设，保存时只添加缺少的部分。',true);
 }
 dismiss();sync();draw();review()
}
function orderDetails(p){
 if(!p.details)return '';
 return '<details><summary>查看槽位变化</summary>'+p.details.map(s=>'<small>'+esc(s)+'</small>').join('')+'</details>'
}

