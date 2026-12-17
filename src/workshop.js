'use strict';
const smithTabs=['巨戟武器','其他武器','防具','护石','猎虫','我的装备'];
function craftGuide(){
 modal('全部调合 · 校准快捷指令','<div class="ribbon">'+glyph('FlaskConical','#129478',24)+'<div class="grow"><h3>'+(db.craft.length?'已识别 '+db.craft.length+' 个配方':'需要一份游戏内样本')+'</h3><small>仅供当前存档使用，保留校准盘后可反复使用。</small></div></div>'+
 '<p>在游戏的快捷轮盘中找一个空的备用盘。命名为 <b>调合校准</b> ，不要加空格。从调合页按顺序设置前三格，每格的数量都选「全部」。</p>'+
 '<div class="summaryBox">01　秘药　　　02　火炎弹　　　03　捕获用麻醉弹</div>'+
 '<p>其他格留空。保存并退出游戏，等 Steam 同步完成，回到这里点「重新读取」。识别成功后，打开任一普通盘，点选方向并选择「全部调合」。</p><p style="margin-top:10px">软件会按这三格识别编号，不区分你在游戏里选的是逐个还是全部，请确认三格都选对。格式不符时不会写入调合指令。</p>',btn('dismiss','知道了','','blue'))
}
const slotName=v=>!db.forge.plans.some(t=>t.holes===v)?'特殊孔位':String(Math.floor(v/10)).padStart(3,'0').split('').map((x,i)=>+x?(i===0&&v%10===1?'武':'防')+x:'').filter(Boolean).join(' · ');
function artInfo(a){
 if(!a)return '';
 const F=db.forge,t=F.pairs.find(y=>y.code===a.pair);
 return [F.attrs.find(x=>x.id===a.perf)?.name,t?.left,t?.right].filter(Boolean).join('　')
}
function weaponInfo(x){
 return x.cat===13?'攻击 '+x.power+'　会心 '+x.crit+'%':x.cat===0?x.series+'　防御 '+x.def:x.random?'可自选技能与孔位':x.skills||x.kind
}
function workHeader(){
 const F=db.forge,tab=filter==='全部'?smithTabs[0]:filter,free=F.free.filter(i=>!pending.has('forge:'+i)).length;
 const kinds=[...new Set((tab==='防具'?F.parts:tab==='我的装备'?[...F.types,...F.parts,'护石','猎虫']:tab.endsWith('武器')?F.types:[]))];
 return '<div class="bench"><div><small>SMITHY　 /　 EQUIPMENT BOX</small><h2>加工屋</h2><p>新装备只放入空格。保存后可在装备预设里更换。</p></div><div class="capacity"><b>'+num(free)+'</b> / 2,400<small>可用空格</small></div></div>'+
 '<div class="tool"><div class="find">'+ico('Search',17)+input('query','search',query,'placeholder="搜索装备、武器种类或技能"')+'</div>'+
 (kinds.length?'<select id="mode" aria-label="筛选种类">'+opt('','所有种类',mode)+kinds.map(x=>opt(x,x,mode)).join('')+'</select>':'')+'</div>'+
 '<div class="tabs">'+smithTabs.map(t=>btn('bench:'+t,t,'',t===tab?'sel':'')).join('')+'<div class="grow"></div><small id="total"></small></div><div id="results"></div>'
}
function forgeResults(){
 const F=db.forge,tab=filter==='全部'?smithTabs[0]:filter,mine=tab==='我的装备';
 const list=mine?F.owned.map(w=>({...F.out[w.key],w})):F.out.filter(x=>tab===smithTabs[0]?x.mode==='巨戟':tab===smithTabs[1]?x.cat===13&&x.mode!=='巨戟':x.cat===({'护石':21,'防具':0,'猎虫':37})[tab]).sort((a,b)=>Number(!!b.random)-Number(!!a.random)||b.rare-a.rare);
 const q=query.trim().toLowerCase(),filtered=list.filter(x=>(!mode||x.kind===mode)&&[x.name,x.kind,x.series,x.skills,x.mode,x.random?'自选 定制 随机':'',x.w?.skills,artInfo(x.w?.art),x.w?String(x.w.i+1):''].join(' ').toLowerCase().includes(q));
 const size=36,max=Math.ceil(filtered.length/size);page=Math.max(0,Math.min(max-1,page));
 $('#total').textContent=num(filtered.length)+' 件';
 const row=x=>{
  const w=x.w,p=w&&pending.has('forge:'+w.i);
  const mark=x.cat===13?crest(x.kind):glyph(x.cat===21?'Gem':x.cat===37?'Bug':'Shirt',x.cat===21?'#875dd5':x.cat===37?'#1aa884':'#407dbd');
  const note=w?.art?artInfo(G('forge:'+w.i,w).art):w?.skills?w.skills+'　'+slotName(w.holes):[weaponInfo(x),x.cat!==21?x.skills:''].filter(Boolean).join('　');
  const sub=w?'#'+(w.i+1)+(w.worn?' · 穿戴中':w.refs.length?' · 预设 '+w.refs.join('/'): ' · 箱内'):'RARE '+x.rare;
  return '<div class="entry '+(p?'editing':'')+'">'+mark+'<div class="grow"><b>'+esc(x.name)+'</b><small class="ell" title="'+esc(note)+'">'+esc(note)+'</small></div><div class="wm"><b>'+esc(x.kind)+'</b><small>'+esc(sub)+'</small></div>'+
  (w?.art?btn('tune:'+w.i,'改词条','SlidersHorizontal','light'):'')+btn('smith:'+x.key+(w?':'+w.i:''),w?'再造一件':x.random?'定制':'制作',w?'Copy':'Plus',w?'btn':'light')+'</div>';
 };
 $('#results').innerHTML=filtered.length?'<div class="card collection forge-list">'+filtered.slice(page*size,(page+1)*size).map(row).join('')+'</div>'+(max>1?'<div class="pager">'+btn('pg:-1','上一页','ChevronLeft','btn',page===0?'disabled':'')+'<span>'+(page+1)+' / '+max+'</span>'+btn('pg:1','下一页','ChevronRight','btn',page>=max-1?'disabled':'')+'</div>':''):empty('没有匹配的装备','可以换个名称或调整分类。','Search');
}
function startForge(id,idx,modify){
 const F=db.forge,w=F.owned.find(x=>x.i===idx),x=F.out[id],target=modify?idx:F.free.find(i=>!pending.has('forge:'+i));
 if(target===undefined)throw Error('没有可用的空装备格。');
 const base={key:id,modify};
 if(x.mode)base.art=w?.art?structuredClone(w.art):x.mode==='巨戟'?{perf:410,pair:301,create:[1,1,1],roll:[11,17,16,16,13]}:{perf:-404001600,pair:0,create:[1,1,1],roll:[7,8,4,4,4]};
 if(x.a===10&&x.cat===13&&!modify)base.insect=F.owned.find(t=>F.out[t.key].cat===37)?.i;
 if(x.cat===0){base.gender=x.both?(w?.g??1):0;base.max=false}
 if(x.random){base.plan=F.plans.findIndex(t=>t.a===x.a&&(!w?.holes||w.holes===t.holes));if(base.plan<0)base.plan=F.plans.findIndex(t=>t.a===x.a);if(x.a===192&&!w)base.plan=F.plans.findIndex(t=>t.a===192&&t.holes===1111&&t.pt.join()==='3,10,0')}
 draft={v:structuredClone(modify?G('forge:'+idx,base):base),base,w,x,target};if(x.random){
  const v=draft.v;v.custom=false;
  const plan=w&&F.plans.findIndex(t=>t.a===x.a&&t.holes===w.holes&&t.pt.every((p,i)=>p?F.lot.some(y=>y.pt===p&&y.code===w.codes[i]):w.codes[i]===0));
  if(plan>=0&&w){v.plan=plan;v.codes=[...w.codes]}fillCodes()
 }
 forgeSheet()
}
function fillCodes(){
 const F=db.forge,v=draft.v,plan=F.plans[v.plan],used=new Set();
 v.codes=plan.pt.map((pt,i)=>{if(!pt)return 0;
  const all=F.lot.filter(x=>x.pt===pt&&!used.has(x.code%1000)),a=all.find(x=>x.code===v.codes?.[i])||all.find(x=>x.code===[3001,1059][i])||all[0];
  used.add(a.code%1000);return a.code})
}
function forgeSheet(){
 const {v,w,x,target}=draft,F=db.forge,a=v.art,gog=x.mode==='巨戟';
 const sel=(k,label,list,s)=>'<div><label for="forge-'+k+'">'+label+'</label><select id="forge-'+k+'" data-smith="'+k+'">'+list.map(([id,n])=>opt(id,n,s)).join('')+'</select></div>';
 let body='<div class="ribbon">'+(x.cat===13?crest(x.kind):glyph(x.cat===21?'Gem':x.cat===37?'Bug':'Shirt','#9560d2',23))+'<div class="grow"><h3>'+esc(x.name)+'</h3><small>'+x.kind+'　·　RARE '+x.rare+'　·　'+esc(weaponInfo(x))+'</small></div><span class="chip">'+(v.modify?'原装备':'新增')+' #'+(target+1)+'</span></div>';
 if(v.modify)body+='<div class="notice">'+ico('Info',16)+(w.worn?'当前穿戴中。':'')+(w.refs.length?'影响引用此武器的预设 '+w.refs.join('、')+'。':'未被预设引用。')+'保留原有装饰品和弩炮零件。</div>';
 if(a){
  let html=sel('perf','武器属性',F.attrs.filter(t=>(t.i>=20)===gog).map(t=>[t.id,t.name]),a.perf);
  if(gog){
   const pair=F.pairs.find(q=>q.code===a.pair);
   for(const [k,n] of [['left','系列技能'],['right','组合技能']])html+=sel(k,n,[...new Set(F.pairs.map(t=>t[k]))].map(q=>[q,q]),pair[k]);
  }
  const fields=(ar,ids,label,prefix)=>ar.map((n,i)=>sel(prefix+i,label+' '+(i+1),ids.map(id=>[id,F.bonuses[id]]),n)).join('');
  body+='<div class="forge-grid">'+html+'</div><div class="forge-grid">'+fields(a.create,[1,2,3],'生产加成','c')+'</div><div class="forge-grid">'+fields(a.roll,gog?[4,6,7,8,9,10,11,12,13,14,15,16,17]:[4,6,7,8],'复原强化','r')+'</div><small class="f-note">自定义组合按存档字段校验，实际游戏可能限制部分词条搭配。</small>';
 }
 if(x.cat===0)body+='<div class="forge-grid duo">'+sel('gender','外观款式',x.both?[[0,'男款'],[1,'女款']]:[[0,'共用']],v.gender)+sel('max','防具强化',[[0,'初始等级'],[1,'常规强化 Lv.'+x.level]],+v.max)+'</div>';
 if(x.random){
  const plan=F.plans[v.plan],plans=F.plans.map((t,i)=>[i,t]).filter(([i,t])=>t.a===x.a);
  body+=sel('custom','生成方式',[[0,'按游戏表组合技能与孔位'],[1,'自由组合 · 单独选择技能、等级和孔位']],+v.custom);
  if(v.custom){
   const codes=[...new Map(F.lot.map(t=>[t.code,t.name]))].sort((a,b)=>a[1].localeCompare(b[1],'zh-CN'));
   body+=sel('holes','装饰孔',[...new Set(F.plans.map(t=>t.holes))].map(n=>[n,slotName(n)]),v.holes);
   body+='<div class="forge-grid">'+v.codes.map((code,i)=>sel('s'+i,'技能 '+(i+1),i?[[0,'无'],...codes]:codes,code)).join('')+'</div><div class="f-note">自由组合允许跨技能点数搭配，可能超出游戏掉落范围。请先离线验证，避免用于联机。</div>';
  }else{
  body+=sel('plan','孔位与技能点数组合',plans.map(([i,t])=>[i,slotName(t.holes)+'　｜　技能点 '+t.pt.join(' / ')]),v.plan);
  body+='<div class="forge-grid">'+plan.pt.map((pt,i)=>pt?sel('s'+i,'技能 '+(i+1)+'　·　'+pt+' 点',F.lot.filter(t=>t.pt===pt).map(t=>[t.code,t.name]),v.codes[i]):'').join('')+'</div><small class="f-note">武为武器孔，防为防具孔。可选技能随点数变化，同一护石不能重复选择同一技能。</small>'
  }
 }
 if(x.cat===13&&x.a===10&&!v.modify)body+=sel('insect','绑定猎虫',F.owned.filter(o=>F.out[o.key].cat===37).map(o=>[o.i,F.out[o.key].name+'　#'+(o.i+1)]),v.insect);
 if(!v.modify)body+='<p class="f-note">新装备不消耗素材，装饰孔留空。制作不会替换现有装备。</p>';
 modal(v.modify?'编辑武器词条':x.random?'定制护石':'制作'+x.kind,body,buttons('makeEquip'),!!a||!!x.random)
}
function smithChoice(el){
 const k=el.dataset.smith,n=+el.value,v=draft.v,a=v.art;
 if(k==='left'||k==='right'){
  const q={...db.forge.pairs.find(x=>x.code===a.pair),[k]:el.value};a.pair=db.forge.pairs.find(x=>x.left===q.left&&x.right===q.right).code
 }else if(k==='perf')a.perf=n;
 else if(/^c\d/.test(k))a.create[+k[1]]=n;
 else if(/^r\d/.test(k))a.roll[+k[1]]=n;
 else if(/^s\d/.test(k))v.codes[+k[1]]=n;
 else if(k==='custom'){v.custom=!!n;if(v.custom)v.holes=db.forge.plans[v.plan].holes;else fillCodes();forgeSheet()}
 else if(k==='holes')v.holes=n;
 else if(k==='plan'){v.plan=n;fillCodes();forgeSheet()}
 else if(k==='max')v.max=!!n;
 else if(k==='insect'||k==='gender')v[k]=n
}
function forgeCommit(){
 const {x,v,base,target}=draft,F=db.forge;
 if(x.random){if(!v.codes[1]&&v.codes[2])throw Error('请先选择第二个技能。');const ids=v.codes.filter(Boolean).map(x=>x%1000);if(new Set(ids).size!==ids.length)throw Error('请使用不同的护石技能。')}
 if(!v.modify&&x.cat===13&&x.a===10&&v.insect===undefined)throw Error('请先添加并保存猎虫。');
 const desc=v.art?artInfo(v.art)+'　'+[...v.art.create,...v.art.roll].map(id=>F.bonuses[id]).join('、'):x.random?v.codes.filter(Boolean).map(n=>F.lot.find(x=>x.code===n).name).join(' · ')+'　'+slotName(v.custom?v.holes:F.plans[v.plan].holes)+(v.custom?'　·　自由组合':''):x.cat===0?(x.both?(v.gender?'女款':'男款'):'共用')+'　Lv.'+(v.max?x.level:1):weaponInfo(x);
 stage('forge:'+target,v.modify?base:null,v,(v.modify?'更改词条':'新增装备')+' #'+(target+1)+' · '+x.name,desc);
 dismiss();draw();toast('已更新更改清单')
}

function hsvStyle([h,s,v]){
 const c=v*s/10000,l=v/100-c/2,sat=l<=0||l>=1?0:(v/100-l)/Math.min(l,1-l);
 return 'hsl('+h+' '+(100*sat)+'% '+(100*l)+'%)'
}
const faceValue=v=>Array.isArray(v)?v.map(n=>Math.round(n)).join(' / '):String(Math.round(v*100)/100);
function facePage(){
 if(!db.face.length)return empty('外貌暂不可用','当前角色外貌字段与受支持版本不匹配。','Lock');
 const tabs=[...new Set(db.face.map(x=>x.tab))],tab=filter==='全部'?tabs[0]:filter;
 const row=x=>{
  const key='face:'+x.i,v=G(key,x.val),color=x.kind==='color',edit=pending.has(key),locked=x.kind==='style'&&x.val>=100;
  let c;
  if(color)c='<div class="hsv"><i style="background:'+hsvStyle(v)+'"></i>'+v.map((n,j)=>'<label>'+['色相','饱和','明度'][j]+input('h'+x.i+'-'+j,'number',n,'data-face="'+x.i+'" data-col="'+j+'" min="0" max="'+(j?100:359)+'" step="any"')+'</label>').join('')+'</div>';
  else if(x.kind==='style')c=locked?'<small>保留已有扩展样式</small>':'<select data-face="'+x.i+'" aria-label="'+x.name+'">'+Array.from({length:x.max-x.min+1},(_,i)=>opt(i+x.min,'样式 '+pad(i+x.min),v)).join('')+'</select>';
  else c='<div class="sldr"><input type="range" data-face="'+x.i+'" min="'+x.min+'" max="'+x.max+'" step="'+x.step+'" value="'+v+'" aria-label="'+x.name+'"><output>'+faceValue(v)+'</output></div>';
  return '<div class="face-row '+(edit?'editing':'')+'"><div><b>'+x.name+'</b><small>原值　'+faceValue(x.val)+'</small></div>'+c+ib('un:'+key,'Undo2','还原原值')+'</div>'
 };
 return '<div class="portrait-head"><div>'+glyph('Palette','#ad7756',26)+'<div><h2>外貌参数</h2><small>共 '+db.face.length+' 项，分组调整</small></div></div>'+'<div class="row">'+btn('tryLook','空槽试妆','Copy','light')+btn('faceundo','重置此页','RotateCcw')+'</div></div>'+
 '<div class="tabs paint-tabs">'+tabs.map(t=>btn('tab:'+t,t,'',t===tab?'sel':'')).join('')+'</div><div class="notice">'+ico('Info',16)+'样式使用存档内部编号。各页修改都会加入清单，可保存至当前角色或复制到空槽试妆。</div><div class="card face-list">'+db.face.filter(x=>x.tab===tab).map(row).join('')+'</div>'
}
function faceInput(el){
 const i=+el.dataset.face,x=db.face[i],key='face:'+i,row=el.closest('.face-row');if(el.value===''||!el.checkValidity())return;
 let v=+el.value;
 if(x.kind==='color'){v=[...G(key,x.val)];v[+el.dataset.col]=+el.value;row.querySelector('i').style.background=hsvStyle(v)}
 if(x.kind==='range'){if(faceValue(v)===faceValue(x.val))v=x.val;row.querySelector('output').textContent=faceValue(v)}
 stage(key,x.val,v,x.tab+' · '+x.name,faceValue(x.val)+' → '+faceValue(v));row.classList.toggle('editing',pending.has(key))
}
function editPiece(j){
 const p=draft.row.parts[j],F=db.forge;
 draft.part=j;
 modal('更换'+p.kind,'<p>可选已有实物或未持有的装备。自动补齐用基础防具与加工屋默认武器词条，随机护石需先在加工屋制作。</p><div class="tool"><div class="find">'+ico('Search',17)+input('findGear','search','','placeholder="搜索名称、类别、技能或装备格编号"')+'</div><select id="gearSource" aria-label="装备来源"><option value="owned">装备箱</option><option value="missing">未持有 · 自动补齐</option><option value="all">全部装备</option></select></div><div class="picklist"></div>',btn('backGear','返回装备预设'),true);
 pieceResults('');$('#findGear').focus()
}
function pieceResults(q){
 const F=db.forge,j=draft.part,ref=draft.v.refs[j];
 const mode=$('#gearSource').value,have=new Set(F.owned.map(w=>w.key));
 const missing=F.out.filter(t=>!t.random&&!have.has(t.key)&&Supply.compatible(t,j)).map(t=>pieceFor(Supply.keyFor(t.key)));
 const result=(mode==='owned'?F.owned:mode==='missing'?missing:[...F.owned,...missing]).filter(w=>{
  const t=F.out[w.key];
  if(!(j===0||j===7?t.cat===13:j===6?t.cat===21:t.cat===0&&t.b===j-1))return false;
  return [t.name,t.kind,w.skills,t.skills,artInfo(w.art),w.i+1].join(' ').includes(q.trim())
 });
 $('.picklist').innerHTML=result.map(w=>{
  const t=F.out[w.key],desc=w.art?artInfo(w.art):w.skills||t.skills||weaponInfo(t);
  return '<div class="entry"><div class="grow"><b>'+esc(t.name)+(w.planned?'　· 自动补齐':'　#'+(w.i+1))+'</b><small>'+esc(t.kind)+'　'+esc(desc)+'</small></div>'+btn('wear:'+w.i,w.i===ref?'已选择':'选用','','light',w.i===ref?'disabled':'')+'</div>';
 }).join('')||'<p>没有符合条件的装备。</p>'
}
function renderPiece(p,j){return presetPart(p,draft.v.refs[j])}
function workshopRoute(key,z,q){
 const i=+z;
 if(key==='bench'){filter=z;page=0;mode='';query='';draw();return}
 if(key==='faceundo'){for(const x of db.face)if(x.tab===(filter==='全部'?'发型':filter))pending.delete('face:'+x.i);sync();draw();return}
 if(key==='smith')return startForge(i,+q,false);
 if(key==='tune')return startForge(db.forge.owned.find(o=>o.i===i).key,i,true);
 if(key==='makeEquip')return forgeCommit();
 if(key==='calibrate')return craftGuide();
 if(key==='pickGear')return editPiece(i);
 if(key==='backGear')return showEditor();
 if(key==='wear'){
  const j=draft.part,r=draft.row.parts[j],w=pieceFor(i);
  if((j===0||j===7)&&draft.v.refs[7-j]===i)throw Error('主副武器需使用不同的实物。');
  draft.v.refs[j]=i;draft.v.parts[j]=[...(r.ref===i?r.gems:w.stones)];showEditor()
 }
}

