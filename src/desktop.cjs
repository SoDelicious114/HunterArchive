'use strict';
const {app,BrowserWindow,ipcMain,dialog,shell,session}=require('electron'),path=require('node:path'),fs=require('node:fs');
const Gallery=require('./gallery.cjs'),Pics=require('./pictures.cjs');
const {Vault,gameState}=require('./storage.cjs');
const {HunterFinder}=require('./finder.cjs');
const {controller,home}=require('./update.cjs');
module.exports=function start({dataRoot,version,base,cache,ready,failed}){
const updater=controller(version,cache);
const finder=new HunterFinder(dataRoot);
let win,vault,closing=false,dirty=false,working=false;
app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
function fail(e){
 const m=e?.message||'';
 if(e?.code==='ERR_ASSERTION'||m.includes('with argument')||m.length>230)return '存档校验或兼容性检查未通过。请确认文件来自这台电脑的 Steam 账号，且版本与本软件匹配。';
 if(e?.code==='ENOENT')return '没有找到文件，请检查存档目录是否完整。';
 if(e?.code==='EACCES'||e?.code==='EPERM')return '目录写入受限，或文件正在被占用。请检查游戏及 Steam 同步状态。';
 return m||'操作没有完成，请重新读取。'
}
async function invoke(action,value){
 if(action==='updateInfo')return {current:version,base,prepared:updater.prepared()};
 if(action==='updateCheck')return updater.checkRelease();
 if(action==='updateWeb'){await shell.openExternal(home);return true}
 if(['updateDownload','updateRestart','updateReset'].includes(action)){
  if(dirty)throw Error('请先保存或撤销当前更改，再更新软件。');
  if(action==='updateDownload')return updater.prepare(value,n=>win?.webContents.send('updateProgress',n));
  if(action==='updateReset'){if(version===base)throw Error('已经是随附版本。');cache.reset()}
  else if(!updater.prepared())throw Error('请先下载更新。');
  closing=true;setImmediate(()=>{app.relaunch();app.quit()});return true
 }
 if(action==='status')return gameState();
 if(action==='findHunters')return finder.scan();
 if(action==='choose'){
  if(dirty)throw Error('请先保存或撤销当前更改，再选择其他目录。');
  const result=await dialog.showOpenDialog(win,{title:'选择包含 data001Slot.bin 的 win64_save 文件夹',properties:['openDirectory'],defaultPath:vault?.dir});
  if(result.canceled)return null;
  return finder.scan(result.filePaths[0]);
 }
 if(action==='openHunter'){
  if(dirty)throw Error('请先保存或撤销当前更改，再切换角色。');
  const next=finder.select(value);
  vault=next.vault;return next.data;
 }
 if(action==='copyPath'){
  const dir=value===null?vault?.dir:finder.resolve(value).dir;
  if(!dir)throw Error('请先选择存档目录。');
  require('electron').clipboard.writeText(dir);return true;
 }
 if(!vault)throw Error('请先读取本作存档。');
 if(action==='read'){
  const next=new Vault(vault.dir,dataRoot),data=next.load(vault.slot);
  if(data.slot!==vault.slot)throw Error('原槽位已清空，请前往「所有角色」重新选择猎人。');
  vault=next;return data;
 }
 if(action==='select')return vault.select(value);
 if(action==='historySource')return vault.prepareHistory(value);
 if(action==='transfer')return vault.transfer(value);
 if(action==='pickSource'){
  const result=await dialog.showOpenDialog(win,{title:'选择你有权使用的 Steam 角色存档',properties:['openFile'],filters:[{name:'角色档 data001Slot.bin',extensions:['bin']}]});
  if(result.canceled)return null;return vault.prepare(result.filePaths[0],value)
 }
 if(action==='photo')return vault.photo(value);
 if(action==='lookup')return Gallery.publicPicture(value);
 if(action==='choosePicture'){
  const result=await dialog.showOpenDialog(win,{title:'选择猎人实拍或分享配图',properties:['openFile'],filters:[{name:'PNG、JPEG 或 WebP 图片',extensions:['png','jpg','jpeg','webp']}]});
  if(result.canceled)return null;return Pics.read(result.filePaths[0])
 }
 if(action==='link'||action==='unlink'||action==='linked')return Pics.linked(dataRoot,vault.account,value.key,action,value.src);
 if(action==='snapGame'){
  if(gameState()!=='running')throw Error('未检测到游戏。请在游戏中打开猎人或外观方案预览后再取景。');
  const {desktopCapturer}=require('electron');
  const sources=await desktopCapturer.getSources({types:['window'],thumbnailSize:{width:1920,height:1080},fetchWindowIcons:false});
  const game=sources.filter(s=>/^(?:Monster Hunter Wilds|怪物猎人[：: ]?荒野)(?:\s*(?:\(.*\)|Ver\..*|v?\d.*|[-—]\s*DirectX.*))?$/i.test(s.name.trim()));
  if(game.length!==1||game[0].thumbnail.isEmpty())throw Error('没有找到唯一的游戏画面。请切换为无边框窗口，或使用导入截图。');
  return 'data:image/jpeg;base64,'+game[0].thumbnail.toJPEG(95).toString('base64')
 }
 if(action==='copyCode'){
  if(!Gallery.valid(value))throw Error('请输入 12 位捏脸码。');require('electron').clipboard.writeText(value);return true
 }
 if(action==='save')return vault.apply(value);
 if(action==='backup')return vault.manual();
 if(action==='restore')return vault.restore(value);
 if(action==='folder'){
  const dir=value==='source'?vault.dir:vault.backupDir;
  if(dir===vault.backupDir)fs.mkdirSync(dir,{recursive:true});
  if(await shell.openPath(dir))throw Error('无法打开文件夹。');return true;
 }
 throw Error('无效操作。')
}
ipcMain.handle('desk',async(ev,action,value)=>{
 if(!win||ev.sender!==win.webContents||ev.senderFrame!==win.webContents.mainFrame||working)return {error:'正在处理上一次操作。'};
 working=true;try{return {value:await invoke(action,value)}}catch(e){return {error:fail(e)}}finally{working=false}
});
ipcMain.on('window',(e,cmd)=>{
 if(e.sender!==win.webContents)return;
 if(cmd==='updatedReady'){ready();return}
 if(cmd==='updateCancel'){updater.cancel();return}
 if(cmd==='min')win.minimize();if(cmd==='max')win.isMaximized()?win.unmaximize():win.maximize();
 if(cmd==='dirty')dirty=true;if(cmd==='clean')dirty=false;
 if(cmd==='close')win.close();if(cmd==='quit'&&!working){closing=true;win.close()}
});
app.whenReady().then(()=>{
 session.defaultSession.setPermissionRequestHandler((wc,perm,cb)=>cb(false));
 session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(details,cb)=>cb({cancel:true}));
 win=new BrowserWindow({width:1290,height:862,minWidth:960,minHeight:680,frame:false,show:false,backgroundColor:'#f5f7fa',icon:path.join(__dirname,'mark.png'),autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,devTools:false,webviewTag:false}});
 win.webContents.on('render-process-gone',()=>failed());
 win.webContents.on('preload-error',()=>failed());
 win.setMenu(null);win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',ev=>ev.preventDefault());
 win.webContents.on('before-input-event',(ev,x)=>{if(x.key==='F5'||(x.control&&x.key.toLowerCase()==='r'))ev.preventDefault()});
 win.once('ready-to-show',()=>win.show());win.on('close',ev=>{if(working){ev.preventDefault();return}if(!closing&&dirty&&!win.webContents.isCrashed()){ev.preventDefault();win.webContents.send('closing')}});
 win.on('closed',()=>{win=null;app.quit()});win.loadFile(path.join(__dirname,'index.html')).catch(failed);
}).catch(failed);
app.on('window-all-closed',()=>app.quit());
}
