'use strict';
let localHunters={groups:[],hints:[]},hunterQuery='',finderError='';
function directoryLine(dir,id=null){
 const code='<span class="saveAddress" title="'+esc(dir)+'">'+esc(dir)+'</span>';
 return '<div class="saveLocation">'+ico('FolderOpen',16)+code+
  ib(id===null?'copyPath':'copyPath:'+id,'Copy','复制存档路径')+
  (id===null?ib('source','Folder','打开存档文件夹'):'')+'</div>';
}
function sourceBar(){
 return '<div class="sourceBar"><b>存档路径</b>'+directoryLine(db.source)+btn('go:hunters','所有角色','SquareStack','link')+'</div>';
}
function locationHint(){
 const hints=localHunters.hints.length?localHunters.hints:['Steam\\userdata\\<Steam 数字账号>\\2246340\\remote\\win64_save'];
 return '<div class="pathHint"><b>存档路径提示</b><p>请选择含有 data001Slot.bin 和 data00-1.bin 的 win64_save 文件夹。数字账号对应 Steam 的 userdata 子目录。</p>'+
  hints.map(t=>'<div class="saveAddress">'+esc(t)+'</div>').join('')+'</div>';
}
function hunterFinder(){
 const {groups}=localHunters,total=groups.reduce((n,g)=>n+g.slots.length,0);
 return '<div class="hunterFinder"><div class="finderBanner"><small>STEAM　/　WILDS ARCHIVE</small><h2>'+
  (total?'找到 '+total+' 名猎人':'查找本机猎人')+'</h2><p>'+
  (groups.length?'已检索 '+groups.length+' 个存档目录。':'自动检索本机 Steam 账号的全部角色槽位。')+
  (db?'当前编辑 '+esc(displayName(0))+' · '+slotTitle(db.slot):total?'选择一名猎人开始编辑。':'')+'</p></div>'+
  '<div class="finderTools"><div class="hunterInput">'+ico('Search',17)+input('hunterQuery','search',hunterQuery,'placeholder="搜索猎人、随从、账号、槽位或路径" aria-label="搜索所有角色"')+'</div>'+
  btn('rescan','重新检索','RefreshCw','btn')+btn('choose','选择存档目录','FolderOpen','blue')+'</div>'+
  (pending.size?'<div class="notice">当前有 '+pending.size+' 项待保存更改。切换猎人前请先保存或撤销。</div>':'')+
  (finderError?'<div role="alert" class="finderIssue">'+esc(finderError)+'</div>':'')+
  '<div id="hunterResults">'+hunterResults()+'</div>'+
  (!total?locationHint():'<details class="folderHelp"><summary>找不到角色？查看存档路径提示</summary>'+locationHint()+'</details>')+'</div>';
}
function hunterResults(){
 const words=hunterQuery.trim().toLowerCase().split(/\s+/);
 const matches=s=>words.every(w=>s.toLowerCase().includes(w));
 const rows=localHunters.groups.map(g=>{
  const label='Steam '+g.account+' '+g.dir;
  const slots=g.slots.filter(s=>matches([label,s.name,s.cat,slotTitle(s.i),'HR '+s.rank].join(' ')));
  if(!slots.length&&!matches(label))return '';
  const render=s=>{
   const current=db?.source===g.dir&&db.slot===s.i&&db.hash===g.hash;
   const a=current?'go:home':'openHunter:'+g.id+':'+s.i;
   const action=g.issue?'':btn(a,current?'当前编辑':'选择角色',current?'CircleCheck':'ArrowRight',current?'light':'btn');
   return '<div class="hunterRow"><span class="hunterNumber">'+slotTitle(s.i)+'</span>'+
    '<div class="hunterLabel"><strong>'+esc(s.name||'未命名猎人')+'</strong><span>HR '+esc(s.rank)+'</span></div>'+
    '<span class="hunterCat">'+ico('Cat',15)+esc(s.cat||'未命名随从')+'</span>'+action+'</div>';
  };
  return '<section class="card hunterGroup" data-directory="'+g.id+'"><div class="between"><h3>Steam '+esc(g.account)+'</h3>'+
   (g.time?'<small>最近存档　'+date(g.time,true)+'</small>':'')+'</div>'+directoryLine(g.dir,g.id)+
   (g.issue?'<div class="finderIssue">'+ico('CircleAlert',15)+esc(g.issue)+'</div>':'')+slots.map(render).join('')+'</section>';
 }).join('');
 if(rows)return rows;
 if(!localHunters.groups.length)return empty('未找到本机存档','如果 Steam 安装在其他位置，可以手动选择存档目录。','FolderOpen');
 return empty('没有匹配的角色','换个名字、槽位或 Steam 数字账号试试。','Search',btn('clearHunterQuery','显示全部角色','','light'));
}
async function findHunters(origin='browse'){
 const manual=origin==='manual';
 if(manual)checkPending();
 try{
  const result=await request(manual?'choose':'findHunters',null,manual?'请选择 win64_save 文件夹':'正在检索所有 Steam 账号的角色…');
  if(!result)return;
  localHunters=result;finderError='';hunterQuery='';
  dismiss();move('hunters');
  if((manual||origin==='startup')&&result.single)return await load('openHunter',result.single);
  if(result.chosen)$('[data-directory="'+result.chosen+'"]')?.scrollIntoView({block:'nearest'});
 }catch(e){
  if(db||manual){toast(e.message);return}
  finderError=e.message;move('hunters');
 }
}
