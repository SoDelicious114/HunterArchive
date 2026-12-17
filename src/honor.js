'use strict';
const hTabs={scale:'大小金冠',fishSize:'鱼类纪录',medal:'勋章',word:'称号',style:'名片样式',mission:'自由任务',journal:'剧情进度'};
const hKinds={plate:'名称牌',backdrop:'背景',pose:'姿势',facial:'表情',word:'称号词',joiner:'连接词',medal:'勋章'};
const hChange=k=>/^(medal|word|joiner|plate|backdrop|pose|facial|pick|motto|scale|fishSize|mission):/.test(k);
const hTab=()=>mode||'scale',hFind=(k,id)=>db.honor[k].find(x=>x.id===id),hOwn=(k,x)=>G(k+':'+x.id,x.has);
const hCurrent=k=>{const i=db.honor.styles.indexOf(k);return G('pick:'+i,db.honor.current[i])};
const hBase=x=>({id:x.id,a:x.a,b:x.b}),hSize=(k,x)=>G(k+':'+x.i,hBase(x));
const hMotto=w=>G('motto:'+w.i,w.values);
const hPhrase=v=>v.map((id,i)=>hFind(i===1?'joiner':'word',id)?.name||'').filter(n=>n!=='（无）').join('')||'未设置称号';
const hMedals=()=>db.honor?.medal.filter(x=>hOwn('medal',x)).length??db.stats.medals;
const hMeasure=(x,n)=>(Math.floor(Math.fround(x.base)*n)/100).toFixed(2);
const hFish=n=>(n/1000).toFixed(3);
const hCan=x=>x.on&&x.seen&&x.ok&&!x.lock;
function hLocked(k,x){
 const v=k==='scale'&&pending.get('boss:'+x.i)?.value;
 return x.locked||!!(v&&v.a+v.b===0)
}
function hUsed(g,id){
 const h=db.honor,style=h.styles.indexOf(g);
 if(style>=0)return pending.get('pick:'+style)?.value===id;
 if(g==='word'||g==='joiner')return h.widgets.some(w=>pending.get('motto:'+w.i)?.value.some((n,i)=>id===n&&(g==='joiner')===(i===1)));
 return false
}
const hMiss=(k,x)=>{
 if(hLocked(k,x))return false;const {a,b}=hSize(k,x);
 return k==='scale'?a>x.small||b<x.gold:a<x.gold
};
const hCrown=label=>'<span class="hGold">'+ico('Crown',14)+label+'</span>';
const hBadge=(label,ok=false)=>'<span class="chip '+(ok?'good':'')+'">'+esc(label)+'</span>';
const hUnavailable=()=>empty('当前角色的档案版本不匹配','已暂停档案编辑，其他可用功能不受影响。','ShieldAlert');
function hToolbar(k){
 const h=db.honor;
 const opts=['全部','仅缺少','已拥有','待保存'];
 const filters={scale:['全部','缺少金冠','双金冠','固定尺寸','待保存'],fishSize:['全部','缺少金冠','已有金冠','待保存'],mission:['全部','可编辑','未完成','已完成','待保存'],journal:['全部','未完成','已完成']};
 const tools={scale:['补齐双金冠','Crown'],fishSize:['补齐鱼类金冠','Fish'],medal:['补齐勋章','Medal'],word:['补齐称号','Tags'],style:['补齐常规样式','Sparkles']};
 let action=tools[k]?btn('hBatch:'+k,tools[k][0],tools[k][1],'blue'):k==='journal'?btn('go:backup','从备份取回角色','History','light'):'';
 if(k==='word')action=btn('hPhraseEdit','组合称号','Pencil','btn',h.widgets.length?'':'disabled')+action;
 const groupOpts=k==='style'?h.styles:k==='word'?['word','joiner']:k==='journal'?['主线使命','次要使命','额外使命']:[];
 const picker=groupOpts.length?'<select id="hKind" aria-label="分类">'+opt('','所有分类',honorKind)+groupOpts.map(v=>opt(v,hKinds[v]||v,honorKind)).join('')+'</select>':'';
 return '<div class="tool hTools"><div class="find">'+ico('Search',16)+input('hQuery','search',query,'placeholder="搜索名称或取得条件"')+'</div>'+picker+'<select id="hFilter" aria-label="状态">'+(filters[k]||opts).map(v=>opt(v,v,filter)).join('')+'</select>'+action+'</div>'
}
let honorKind='';
function honorPage(){
 const h=db.honor;if(!h)return hUnavailable();
 const k=hTab(),w=h.widgets[0],c=h.scale.filter(x=>!hLocked('scale',x)),done=c.filter(x=>!hMiss('scale',x)).length;
 const paths=Object.entries(hTabs).map(([j,t])=>btn('hTab:'+j,t,'',j===k?'sel':'')).join('')+btn('hAll','一次补齐','Sparkles','hAll');
 const tag=(tab,n,v,img)=>btn('hTab:'+tab,ico(img,20)+'<span><b>'+v+'</b><small>'+n+'</small></span>','','hBadge');
 return '<div class="hBanner"><div class="hID"><small>'+slotTitle(db.slot)+'　 /　HR '+recordStats().rank+'</small><b class="ell">'+esc(displayName(0))+'</b>'+
 (w?btn('hPhraseEdit','<span class="ell">'+esc(hPhrase(hMotto(w)))+'</span>'+ico('Pencil',12),'','hName'):'<small>未放置称号组件</small>')+'</div><div class="hBadges">'+
 tag('scale','双金冠',done+' / '+c.length,'Crown')+tag('medal','猎人勋章',hMedals()+' / 50','Medal')+tag('word','称号词',h.word.filter(x=>hOwn('word',x)).length+' / '+h.word.length,'Tags')+'</div></div>'+
 '<div class="tabs hTabs">'+paths+'</div>'+(k==='style'?'<div class="hChosen">'+h.styles.map(t=>btn('hFocus:'+t,'<small>'+hKinds[t]+'</small><b class="ell">'+esc(hFind(t,hCurrent(t))?.name||'未识别')+'</b>','','card')).join('')+'</div>':'')+
 hToolbar(k)+'<div id="hResults"></div>'
}
function hMove(k){
 view='honor';mode=k;filter='全部';query='';honorKind='';page=0;draw();$('#body').scrollTop=0
}
function hSized(k,x){
 if(hLocked(k,x))x={...x,locked:true};
 const {a,b}=hSize(k,x),fish=k==='fishSize',id=k+':'+x.i;
 const min=a<=x.small,max=b>=x.gold;
 const badge=x.locked?hBadge(x.fixed?'固定尺寸':'没有纪录'):fish?(a>=x.gold?hCrown('金冠'):hBadge('未达金冠')):min&&max?hCrown('双金冠'):min?hCrown('小金冠'):max?hCrown('大金冠'):hBadge(b>=x.silver?'银冠':'缺双金');
 const pair=fish?[hFish(a),hFish(b)]:[hMeasure(x,a),hMeasure(x,b)];
 const cell=(n,title,ok)=>'<span class="hSize">'+(x.locked&&!x.fixed||!fish&&x.a>x.b?'—':(ok?ico('Crown',13):'')+n+'<small>'+title+'</small>')+'</span>';
 return btn('hSize:'+id,'<b class="ell">'+esc(x.name)+'</b>'+cell(pair[0],fish?'金冠 ≥ '+hFish(x.gold):a+'%',!x.locked&&(fish?a>=x.gold:min))+cell(pair[1],fish?'最大重量':b+'%',!fish&&!x.locked&&max)+'<span>'+badge+'</span>'+ico(x.locked?'Lock':'Pencil',15),'','hLine '+(pending.has(id)?'rEdit':''),x.locked?'disabled':'')
}
function hEntry(k,x){
 const key=k+':'+x.id,own=hOwn(k,x),style=db.honor.styles.includes(k),using=style&&hCurrent(k)===x.id,mark=k==='medal'?'Medal':style?'Palette':'Tags';
 const state=using?hBadge('使用中',true):style&&(own||!x.lock)?btn('hStyle:'+key,own?'使用':'解锁并使用','','light'):own?hBadge('已拥有',true):x.lock?hBadge('特典保护'):btn('hUnlock:'+key,'解锁','Unlock','light');
 return '<div class="entry '+(pending.has(key)||using&&pending.has('pick:'+db.honor.styles.indexOf(k))?'editing':'')+'">'+glyph(mark,k==='medal'?'#b17d28':style?'#805acc':'#337bd1')+'<div class="grow"><b>'+esc(x.name)+'</b>'+(k==='medal'?'':'<span class="hType">'+hKinds[k]+'</span>')+'<small>'+esc(x.desc)+'</small></div>'+state+'</div>'
}
function hTasks(k,x){
 if(k==='journal')return '<div class="entry">'+glyph('BookOpen',x.done?'#178a79':'#ad803c')+'<div class="grow"><b>'+esc(x.name)+'</b><small>'+esc(x.kind)+(x.chapter?'　·　第 '+x.chapter+' 章':'')+'　·　'+x.part+' / '+x.ids.length+' 项完成标记</small></div>'+hBadge(x.done?'已记录完成':'未全部完成',x.done)+'</div>';
 const key='mission:'+x.id,done=G(key,x.done),reason=!x.on?'未开放':!x.seen?'尚未确认':!x.ok?'标记不一致':x.lock?'关联任务保护':'可编辑';
 return '<div class="entry '+(pending.has(key)?'editing':'')+'">'+glyph('ScrollText',done?'#148574':'#c18c33')+'<div class="grow"><b>'+esc(x.name)+'</b><small>★ '+x.lv+'　·　HR '+x.hr+'　·　'+reason+'</small></div>'+hBadge(done?'已完成':'未完成',done)+(hCan(x)?ib('hMission:'+x.id,'Pencil','更改完成标记'):ico('Lock',15))+'</div>'
}
function hResults(){
 if(!$('#hResults'))return;
 const h=db.honor,k=hTab(),size=['scale','fishSize'].includes(k),fish=k==='fishSize',task=k==='journal'||k==='mission';
 const groups=k==='style'?h.styles:k==='word'?['word','joiner']:k==='mission'?['free']:[k];
 let a=groups.flatMap(g=>h[g].map(x=>({g,x}))),note='';
 if(size){
  a.sort((u,v)=>(u.x.locked-v.x.locked)||Number(hMiss(k,v.x))-Number(hMiss(k,u.x)));
  note=fish?'以三位小数显示尺寸和重量，分别保留最高纪录。只改已捕获的鱼。':'按物种判断金冠，只补缺少的一侧。固定尺寸、未登记和没有狩猎纪录的怪物保留原值。'
 }else if(task){
  note=k==='mission'?'仅可调整已开放、状态一致的独立任务标记。不会结算奖励或改累计次数。':'按存档中的使命标记汇总。可从备份取回一个角色的完整进度，包含该角色的装备和物品。'
 }else{
  a.sort((u,v)=>Number(!!u.x.lock&&!u.x.has)-Number(!!v.x.lock&&!v.x.has)||Number(u.x.has)-Number(v.x.has));
  note=k==='medal'?'勋章仅改本地档案。「飞鸟连西东」需要其余 49 枚齐全。':k==='style'?'名称牌、背景、姿势和表情按游戏原名显示。已持有的特典可切换，未持有的 DLC 和特典会跳过。':'可按中文名称或取得条件搜索。点「组合称号」搭配前后两个词与连接词。'
 }
 const all=a.length,needle=query.trim().toLowerCase();
 a=a.filter(({g,x})=>{
  if(['style','word','journal'].includes(k)&&honorKind&&honorKind!==(k==='journal'?x.kind:g))return false;
  if(![x.name,x.desc,x.kind,x.code,x.chapter].join(' ').toLowerCase().includes(needle))return false;
  if(filter==='全部')return true;
  if(filter==='待保存')return hUsed(g,x.id)||pending.has((k==='mission'?k:g)+':'+(size?x.i:x.id));
  if(size)return filter==='固定尺寸'?x.fixed:!hLocked(k,x)&&((filter==='缺少金冠')===hMiss(k,x));
  if(task)return filter==='可编辑'?hCan(x):(filter==='已完成')===(k==='journal'?x.done:G('mission:'+x.id,x.done));
  return filter==='仅缺少'?!hOwn(g,x):hOwn(g,x)
 });
 const pages=Math.ceil(a.length/42);page=Math.max(0,Math.min(page,pages-1));
 const pager=pages>1?'<div class="row">'+btn('hPage:-1','','ChevronLeft','icon',page?'':'disabled')+'<small>'+(page+1)+' / '+pages+'</small>'+btn('hPage:1','','ChevronRight','icon',page+1<pages?'':'disabled')+'</div>':'';
 $('#hResults').innerHTML='<div class="hHint"><small>'+esc(note)+'</small><small>'+a.length+' / '+all+' 项</small>'+pager+'</div>'+
 (a.length?'<div class="card recTable">'+(size?'<div class="hLine rHead"><span>物种</span><span>'+(fish?'最大尺寸':'最小尺寸')+'</span><span>'+(fish?'最大重量':'最大尺寸')+'</span><span>纪录</span><span></span></div>':'')+
 a.slice(page*42,page*42+42).map(({g,x})=>size?hSized(k,x):task?hTasks(k,x):hEntry(g,x)).join('')+'</div>':empty('没有匹配的条目','可以更换筛选或搜索条件。','Search'))
}
function hAward(k,x,auto=false){
 if(x.has||x.lock||auto&&hOwn(k,x))return;
 stage(k+':'+x.id,false,true,hKinds[k]+' · '+x.name,'未拥有 → 解锁',true);
 if(auto)pending.get(k+':'+x.id).autoHonor=true
}
function hSelect(k,id){
 const h=db.honor,x=hFind(k,id),i=h.styles.indexOf(k),old=h.current[i];
 if(!x||x.lock&&!x.has)throw Error('受保护的档案样式。');
 hAward(k,x,true);stage('pick:'+i,old,id,'使用'+hKinds[k],(hFind(k,old)?.name||'原样式')+' → '+x.name,true)
}
function hStageSize(k,x,y){
 const raw=hBase(x),msg=(a,b)=>k==='scale'?a+'% / '+b+'%':hFish(a)+' / '+hFish(b);
 stage(k+':'+x.i,raw,y,x.name+(k==='scale'?' · 最小 / 最大':' · 尺寸 / 重量'),msg(x.a,x.b)+' → '+msg(y.a,y.b),true)
}
function hFinish(){
 hDependencies();dismiss();sync();draw();toast(pending.size?'已加入更改，保存前可逐项检查。':'已恢复原值。')
}
function hDependencies(){
 const h=db?.honor;if(!h)return;
 if(hMedals()<50)pending.delete('medal:1');
 const owned=(k,id)=>{const x=hFind(k,id);return x&&hOwn(k,x)};
 h.styles.forEach((k,i)=>{if(!owned(k,hCurrent(k)))pending.delete('pick:'+i)});
 for(const w of h.widgets)if(!hMotto(w).every((id,i)=>owned(i===1?'joiner':'word',id)))pending.delete('motto:'+w.i);
 for(const [key,p] of pending)if(p.autoHonor){const [g,id]=key.split(':');if(!hUsed(g,+id))pending.delete(key)}
}
function hMissing(k){
 const h=db.honor,size=k==='scale'||k==='fishSize';
 const groups=k==='word'?['word','joiner']:k==='style'?h.styles:[k];
 const list=[];
 for(const g of groups)for(const x of h[g]){
  if(size){
   if(!hMiss(k,x))continue;
   const {a,b}=hSize(k,x),y={id:x.id,a:k==='scale'?Math.min(x.small,a):x.gold+1,b:k==='scale'?Math.max(b,x.gold):b};
   list.push({x,g,y,label:x.name,desc:k==='scale'?a+' / '+b+'% → '+y.a+' / '+y.b+'%':hFish(a)+' → '+hFish(y.a)})
  }else if(!x.lock&&!hOwn(g,x))list.push({x,g,label:x.name,desc:hKinds[g]})
 }
 return list
}
function hAll(){
 const groups=[['scale','大型怪物双金冠','保留更好的尺寸'],['fishSize','鱼类金冠','保留最高重量'],['medal','猎人勋章','包含全部勋章奖励'],['word','称号词和连接词','保留当前组合'],['style','名片样式','跳过 DLC 和特典']];
 const sets=groups.map(([k,label,note])=>({k,label,note,items:hMissing(k)}));
 if(!sets.some(x=>x.items.length))return toast('当前角色所有可补的收藏均已齐全。');
 draft={sets};
 modal('一次补齐收藏','<p>只补 '+esc(displayName(0))+' 在'+slotTitle(db.slot)+' 缺少的项目。可展开任一类核对明细。</p><div class="hBundle">'+sets.map(({k,label,note,items},i)=>'<section><div class="between"><input class="hGroup" type="checkbox" id="hGroup'+i+'" '+(items.length?'checked':'disabled')+'><label for="hGroup'+i+'">'+label+'<small>'+note+'</small></label><b>'+(items.length?items.length+' 项':'已齐全')+'</b></div>'+(items.length?'<details class="rDetails"><summary>查看明细</summary>'+items.map(x=>'<div><span>'+esc(x.label)+'</span><span>'+esc(x.desc)+'</span></div>').join('')+'</details>':'')+'</section>').join('')+'</div>'+rHint('保留狩猎计数、任务、剧情进度和使用中的名片样式。加入更改后仍需在右上角确认保存。'),'<b id="hTotal" class="grow"></b>'+buttons('hConfirm','加入更改'));
 hSum()
}
function hSum(){
 draft.list=draft.sets.flatMap((x,i)=>$('#hGroup'+i).checked?x.items:[]);
 $('#hTotal').textContent='共 '+draft.list.length+' 项';$('.sheet footer .blue').disabled=!draft.list.length
}
function hBatch(k){
 const list=hMissing(k),size=k==='scale'||k==='fishSize';
 if(!list.length)return toast('这一类已没有可补齐的项目。');
 draft={list};
 const main=size?'只补未达到门槛的纪录。'+(k==='scale'?'已有的更小或更大尺寸会保留。':'不改捕获次数和最大重量。'):'仅解锁本地收藏，当前称号、使用中的名片样式和任务进度保持不变。';
 modal('补齐'+hTabs[k]+' · '+list.length+' 项','<p>'+main+'本次包含该分类下的所有缺项，不受搜索和筛选影响。</p><div class="hBatch">'+list.map(x=>'<div class="between"><b>'+esc(x.label)+'</b><span>'+esc(x.desc)+'</span></div>').join('')+'</div>'+rHint('未登记、受保护或已拥有的项目已跳过。确认后可以在更改清单中撤销。'),buttons('hConfirm','加入更改'))
}
function hSizeModal(k,i){
 const x=db.honor[k].find(x=>x.i===i);if(!x||hLocked(k,x))throw Error('没有可编辑的尺寸纪录。');
 const {a,b}=hSize(k,x),fish=k==='fishSize';draft={x,k};
 const f=(id,label,n)=>'<div><label for="'+id+'">'+label+'</label>'+input(id,'number',fish?hFish(n):n,'class="hNumeric" step="'+(fish?'.001':'1')+'" min="'+(fish?'.001':'1')+'"')+'</div>';
 modal(x.name+' · '+(fish?'鱼类纪录':'尺寸纪录'),'<div class="row rFields">'+f('hA',fish?'最大尺寸':'最小尺寸（%）',a)+f('hB',fish?'最大重量':'最大尺寸（%）',b)+'</div><div class="summaryBox" id="hSizeShow"></div>'+
 '<div class="row wrap">'+(fish?btn('hSet:fish','补到金冠','Crown','light'):btn('hSet:min','小金冠','Crown','light')+btn('hSet:max','大金冠','Crown','light')+btn('hSet:both','双金冠','Crown','light'))+'</div>'+
 rHint(fish?'尺寸范围 '+hFish(x.low)+' – '+hFish(x.high)+'，金冠起点 '+hFish(x.gold)+'。尺寸和重量独立，均保留三位小数。':'以标准尺寸为 100%。常规范围 '+x.low+'% – '+x.high+'%'+(x.special?'，另有剧情尺寸 '+x.special+'%':'')+'。小金冠 ≤ '+x.small+'%，银冠 ≥ '+x.silver+'%，大金冠 ≥ '+x.gold+'%。'),
 btn('hSet:reset','恢复原值','Undo2','link')+'<div class="grow"></div>'+buttons('hSizeSave'));
 hSizeRefresh()
}
function hSizeRefresh(){
 const {x,k}=draft,fish=k==='fishSize',a=$('#hA'),b=$('#hB');
 const value=el=>el.validity.valid&&el.value?Math.round(+el.value*(fish?1000:1)):NaN;
 const l=value(a),r=value(b),inSize=n=>n>=x.low&&n<=x.high||n===x.special;
 const ok=Number.isInteger(l)&&Number.isInteger(r)&&(l===x.a||inSize(l))&&(fish?r>0&&r<=2147483647:(r===x.b||inSize(r))&&r>=l);
 draft.next=ok?{id:x.id,a:l,b:r}:null;$('.sheet footer .blue').disabled=!ok;
 $('#hSizeShow').textContent=!ok?'请核对数值范围和精度，最小值不能高于最大值。':fish?'尺寸 '+hFish(l)+'　·　重量 '+hFish(r)+'　·　'+(l>=x.gold?'金冠':'未达金冠'):
 '最小 '+hMeasure(x,l)+(l<=x.small?' 小金冠':'')+'　/　最大 '+hMeasure(x,r)+(r>=x.gold?' 大金冠':r>=x.silver?' 银冠':'')
}
function hSizeSet(which){
 const {x,k}=draft,a=$('#hA'),b=$('#hB'),fish=k==='fishSize';
 if(which==='reset'){a.value=fish?hFish(x.a):x.a;b.value=fish?hFish(x.b):x.b}
 else if(fish)a.value=hFish(Math.max(Math.round(+a.value*1000),x.gold+1));
 else{
  if(which==='min'||which==='both')a.value=Math.min(+a.value||x.small,x.small);
  if(which==='max'||which==='both')b.value=Math.max(+b.value,x.gold)
 }
 hSizeRefresh()
}
function hPhraseEdit(selected){
 const h=db.honor,w=h.widgets.find(x=>x.i===selected)||h.widgets[0];
 if(!w)return toast('此角色没有放置称号组件，先在游戏中放置后再编辑。');
 draft={w,words:hMotto(w).slice()};
 const row=(n,label)=>'<div class="hPick"><label>'+label+'</label>'+input('hFind'+n,'search','','class="findWords" data-index="'+n+'" placeholder="搜索'+label+'"')+'<select id="hChoice'+n+'" class="wordList" data-index="'+n+'" aria-label="'+label+'" size="8"></select></div>';
 modal('组合称号',(h.widgets.length>1?'<select id="hWidget">'+h.widgets.map(t=>opt(t.i,'称号组件 · '+t.slot,w.i)).join('')+'</select>':'')+'<div class="hPhrase" id="hPreview"></div><div class="hPicks">'+row(0,'前缀')+row(1,'连接词')+row(2,'后缀')+'</div><div id="hPhraseHint"></div>',btn('hOriginal','原称号','Undo2','link')+'<div class="grow"></div>'+buttons('hPhraseSave'),true);
 for(let j=0;j<3;j++)hWords(j);hPhraseShow()
}
function hWords(j){
 const k=j===1?'joiner':'word',s=$('#hFind'+j).value.trim().toLowerCase(),id=draft.words[j];
 const a=db.honor[k].filter(x=>x.name.toLowerCase().includes(s));
 const el=$('#hChoice'+j);
 el.innerHTML=a.map(x=>opt(x.id,x.name+(hOwn(k,x)?'':'　· 待解锁'),id)).join('')||'<option disabled>未找到</option>';
 el.value=String(id);el.selectedOptions[0]?.scrollIntoView({block:'nearest'})
}
function hPhraseShow(){
 const a=draft.words,missing=new Set();let valid=true;
 for(const [i,id] of a.entries()){
  const k=i===1?'joiner':'word',x=hFind(k,id);
  if(!x)valid=false;else if(!hOwn(k,x))missing.add(x.name)
 }
 $('#hPreview').textContent=hPhrase(a);
 $('#hPhraseHint').innerHTML=rHint(!valid?'请为每一栏选择有效的词。':missing.size?'会同时解锁「'+esc([...missing].join('」「'))+'」。':'可选择「（无）」留空。三个位置分别选择后，以顶部的组合为准。');
 $('.sheet footer .blue').disabled=!valid
}
function hPhraseSave(){
 const {w,words}=draft;
 words.forEach((id,j)=>{const k=j===1?'joiner':'word';hAward(k,hFind(k,id),true)});
 stage('motto:'+w.i,w.values,words,'显示称号',hPhrase(w.values)+' → '+hPhrase(words),true);hFinish()
}
function hInput(el){
 if(el.classList.contains('hGroup'))return hSum();
 if(el.id==='hQuery'){query=el.value;page=0;hResults()}
 if(el.id==='hKind'||el.id==='hFilter'){
  if(el.id==='hKind')honorKind=el.value;else filter=el.value;
  page=0;hResults()
 }
 if(el.classList.contains('hNumeric'))hSizeRefresh();
 if(el.classList.contains('findWords'))hWords(+el.dataset.index);
 if(el.classList.contains('wordList')&&el.value){draft.words[+el.dataset.index]=+el.value;hPhraseShow()}
 if(el.id==='hWidget')hPhraseEdit(+el.value)
}
async function hAction(key,z,q){
 const h=db.honor;
 if(key==='hHistory'){
  checkPending();const result=await request('historySource',z,'正在核验备份和角色进度…');
  return transferDialog(undefined,undefined,result)
 }
 if(key==='hTab')return hMove(z);
 if(!h)return;
 if(key==='hPage'){page+=+z;hResults();$('#body').scrollTop=0;return}
 if(key==='hFocus'){honorKind=z;filter='全部';query='';page=0;draw();return}
 if(key==='hSize')return hSizeModal(z,+q);
 if(key==='hSet')return hSizeSet(z);
 if(key==='hSizeSave'){hSizeRefresh();if(!draft.next)return;hStageSize(draft.k,draft.x,draft.next);return hFinish()}
 if(key==='hAll')return hAll();
 if(key==='hBatch')return hBatch(z);
 if(key==='hConfirm'){
  for(const {x,g,y} of draft.list){if(y)hStageSize(g,x,y);else hAward(g,x)}
  return hFinish()
 }
 if(key==='hUnlock'){
  const x=hFind(z,+q);
  if(z==='medal'&&x.id===1&&hMedals()<49)return hBatch('medal');
  hAward(z,x);return hFinish()
 }
 if(key==='hStyle'){hSelect(z,+q);return hFinish()}
 if(key==='hPhraseEdit')return hPhraseEdit();
 if(key==='hPhraseSave')return hPhraseSave();
 if(key==='hOriginal'){
  draft.words=draft.w.values.slice();for(let j=0;j<3;j++){$('#hFind'+j).value='';hWords(j)}return hPhraseShow()
 }
 if(key==='hMission'){
  const x=h.free.find(t=>t.id===+z);if(!x||!hCan(x))return;
  const done=G('mission:'+x.id,x.done);draft={x,done:!done};
  modal(x.name,'<p>只修改本地自由任务的完成标记、任务记录和对应目标。任务奖励、剧情进度、完成次数和装备保持不变。游戏可能在读取时重新核算。</p><div class="summaryBox">'+(done?'已完成 → 未完成':'未完成 → 已完成')+'</div>',buttons('hMissionSave'));return
 }
 if(key==='hMissionSave'){
  const {x,done}=draft;stage('mission:'+x.id,x.done,done,x.name+' · 自由任务',done?'未完成 → 已完成':'已完成 → 未完成',true);hFinish()
 }
}

