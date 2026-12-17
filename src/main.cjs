'use strict';
const {app}=require('electron'),path=require('node:path'),crypto=require('node:crypto');
const {store}=require('./update-store.cjs');
const base=require('./package.json').version;
const dataRoot=path.join(process.env.LOCALAPPDATA||app.getPath('appData'),'HunterArchive');
app.setPath('userData',dataRoot);app.setAppUserModelId('HunterArchive.Wilds');
if(!app.requestSingleInstanceLock()){app.quit()}else{
 const id=crypto.createHash('sha256').update(process.execPath.toLowerCase()).digest('hex').slice(0,20);
 const cache=store(path.join(dataRoot,'versions',id),base),selected=cache.select();
 let settled=false,watch;
 function failed(err){
  if(settled)return;
  settled=true;clearTimeout(watch);
  if(selected.dir){
   if(!selected.trial)cache.reset();
   app.relaunch();app.exit(1)
  }else{
   require('electron').dialog.showErrorBox('猎人档案','无法启动，请重新解压完整便携包。');
   app.exit(1)
  }
 }
 function ready(){
  if(settled)return;
  try{selected.confirm();settled=true;clearTimeout(watch)}catch(e){failed(e)}
 }
 if(selected.dir)watch=setTimeout(failed,60000);
 try{
  const start=require(path.join(selected.dir||__dirname,'desktop.cjs'));
  start({dataRoot,base,version:selected.version,cache,ready,failed})
 }catch(e){failed(e)}
}
