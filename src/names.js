'use strict';
const actualName=i=>db.stats[NameRules.roles[i].key]??'';
const displayName=i=>G('name:'+i,actualName(i));
function nameModal(){
 const changed=NameRules.roles.some((_,i)=>displayName(i)!==actualName(i));
 const rows=NameRules.roles.map((r,i)=>'<div class="nameLine">'+glyph(r.icon,r.tone,22)+'<div class="nameField"><div class="nameCaption"><label for="actor'+i+'">'+r.label+'</label><small class="ell" title="'+esc(actualName(i))+'">原名　'+esc(actualName(i)||'未命名')+'</small></div><div class="nameInput">'+input('actor'+i,'text',displayName(i),'class="newName" data-role="'+i+'" spellcheck="false" autocomplete="off" aria-describedby="check'+i+'"')+'<small></small></div><span class="nameError" id="check'+i+'"></span></div>'+ib('resetActor:'+i,'Undo2','还原'+r.label+'的原名')+'</div>').join('');
 modal('修改名字','<div class="nameSub"><span class="chip good">'+slotTitle(db.slot)+'</span>只修改当前角色及其伙伴，猎人 ID 不变。</div><div class="nameRows">'+rows+'</div><div class="nameHelp">'+ico('Info',16)+'<span>全角计 2 格，英文和数字计 1 格，共 20 格。游戏可能会另行检查命名用语。</span></div>',btn('resetNames','全部还原','','link')+'<div class="grow"></div>'+buttons('stageNames','加入更改'));
 refreshNames();const first=$('#actor0');first.focus();if(!changed)first.select()
}
function nameStatus(el,unchanged=false){
 const field=el.closest('.nameField'),v=el.value;
 const msg=unchanged?'':NameRules.problem(v);
 el.setAttribute('aria-invalid',String(!!msg));
 field.querySelector('.nameError').textContent=msg;
 field.querySelector('.nameInput small').textContent=NameRules.width(v)+' / 20';
 field.classList.toggle('bad',!!msg);
 return !msg
}
function refreshNames(){
 let invalid=false,modified=false;
 for(const [i,el] of $$('.newName').entries()){
  const same=el.value===actualName(i);
  if(!nameStatus(el,same))invalid=true;
  if(el.value!==displayName(i))modified=true;
  const line=el.closest('.nameLine');line.classList.toggle('altered',!same);
  line.querySelector('button').disabled=same;
 }
 $('.sheet footer .blue').disabled=invalid||!modified
}
function stageNames(){
 const names=$$('.newName').map(el=>el.value);
 if(names.length!==4)return;
 for(const [i,v] of names.entries()){
  if(v!==actualName(i)&&NameRules.problem(v))throw Error(NameRules.problem(v))
 }
 names.forEach((v,i)=>{
  const r=NameRules.roles[i];
  stage('name:'+i,actualName(i),v,slotTitle(db.slot)+' · '+r.label+'名字',(actualName(i)||'未命名')+' → '+v,true)
 });
 dismiss();sync();draw();
 toast(names.some((x,i)=>x!==actualName(i))?'名字已加入更改，保存后写入。':'已恢复原名。')
}
function nameAction(k,i){
 if(k==='names')return nameModal();
 if(k==='stageNames')return stageNames();
 if(k==='resetNames')$$('.newName').forEach((el,n)=>el.value=actualName(n));
 if(k==='resetActor')$('#actor'+i).value=actualName(i);
 refreshNames()
}
function nameForCopy(original){
 return '<div class="nameField copyAs"><label for="copyAs">新猎人名字 <small>　可选，留空沿用原名</small></label><div class="nameInput">'+input('copyAs','text','','spellcheck="false" autocomplete="off" placeholder="'+esc(original)+'" aria-describedby="copyError"')+'<small>0 / 20</small></div><span class="nameError" id="copyError"></span></div>'
}
function copyName(){
 const el=$('#copyAs');
 if(!el||el.value==='')return '';
 const err=NameRules.problem(el.value);
 if(err)throw Error(err);
 return el.value
}
function markNameInput(el){
 if(el.classList.contains('newName'))refreshNames();
 if(el.id==='copyAs')$('.sheet footer .blue').disabled=!nameStatus(el,el.value==='')
}

