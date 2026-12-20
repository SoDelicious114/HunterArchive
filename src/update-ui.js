'use strict';
let versionInfo,updateOffer;
function updateButton(){
 return '<div class="between updateTop">'+glyph('ArrowUp','#1772ec',20)+'<div class="grow"><b>软件更新</b><small>当前版本 '+esc(versionInfo?.current||'')+'　·　GitHub 正式版</small></div>'+btn('updateCheck',versionInfo?.prepared?'重启更新':'检查更新','RefreshCw','light')+'</div>'
}
function updateSheet(msg='',loading=false){
 const x=updateOffer,v=versionInfo,done=v.prepared;
 const title=done?'已就绪，重启后生效':loading?'正在下载更新':msg?'暂时无法更新':x?.available?'发现新版本 '+x.version:'已是最新版本';
 const head='<div class="updateTop">'+glyph(done||!msg&&!x?.available?'CircleCheck':'ArrowUp','#1671ed',22)+'<div><b>'+esc(title)+'</b><small>猎人档案 '+esc(v.current)+(x?.available?'　→　'+esc(x.version):'')+'</small></div></div>';
 let body=msg?'<p>'+esc(msg)+'</p>':'';
 if(msg&&x?.available)body+='<p>可以重新检查，也可以点击「发布页」在浏览器下载完整便携包。</p>';
 if(loading)body+='<progress id="releaseProgress" max="100" value="0"></progress><p id="releaseStatus">正在连接 GitHub…</p>';
 else if(done)body+='<p>已校验 '+esc(done)+' 的签名和文件。可以立即重启，或下次打开时使用新版。</p>';
 else if(x?.available&&!msg){
  body+='<div class="updateNotes">'+esc(x.notes.replace(/^#+ /gm,'').replaceAll('**','').replaceAll(String.fromCharCode(96),''))+'</div>'+
  (x.ready?'<p>更新包约 '+(x.size/1048576).toFixed(1)+' MiB。下载后会检查签名与文件，确认重启前可继续使用当前版本。</p>':'<p>此版本需要完整便携包，请前往发布页下载。</p>')
 }else if(!msg)body+='<p>当前软件已是最新正式版。检查更新只访问本项目的 GitHub 发布页。</p>';
 let foot=loading?btn('updateCancel','取消下载'):btn('settings','返回设置')+btn('updateWeb','发布页','ArrowUpRight','link')+'<div class="grow"></div>';
 if(!loading){
  if(done)foot+=btn('updateRestart','立即重启','','blue');
  else if(x?.available&&x.ready&&!msg)foot+=btn('updateDownload','下载并校验','ArrowDown','blue');
  else if(msg)foot+=btn('updateCheck','重新检查','RefreshCw','blue');
  else foot+=btn('dismiss','完成','','blue')
 }
 modal('软件更新',head+body,foot);
 if(loading)$('[data-a="updateCancel"]').onclick=()=>api.window('updateCancel')
}
async function updateAction(key){
 if(key==='updateWeb')return request(key,null,'正在打开 GitHub…');
 if(key==='updateBack')return modal('恢复随附版本？','<p>重启后使用完整便携包内的 '+esc(versionInfo.base)+'，保留本机存档和备份。</p>',btn('settings','返回')+btn('updateReset','恢复并重启','','blue'));
 if(['updateDownload','updateRestart','updateReset'].includes(key)&&pending.size)throw Error('请先保存或撤销现有更改。');
 try{
  if(key==='updateCheck'){
   updateOffer=null;
   if(!versionInfo.prepared)updateOffer=await request(key,null,'正在检查 GitHub 正式版…');
   updateSheet()
  }
  if(key==='updateDownload'){
   const target=updateOffer.version;
   updateSheet('',true);busy=true;
   try{
    const r=await api.call(key,target);
    if(r.error)throw Error(r.error);versionInfo.prepared=r.value
   }finally{busy=false}
   updateSheet()
  }
  if(key==='updateRestart'||key==='updateReset')await request(key,null,'正在重启猎人档案…')
 }catch(e){updateSheet(e.message||'请稍后重试。')}
}
function receiveUpdate(n){
 const bar=$('#releaseProgress');
 if(bar){bar.value=n;$('#releaseStatus').textContent=n>=99?'正在核对文件与签名…':'已下载 '+n+'%'}
}
async function startup(){
 const info=await api.call('updateInfo');
 if(!info.value)throw Error('无法读取当前版本');
 versionInfo=info.value;
 await findHunters('startup');
 api.window('updatedReady')
}
