const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('hunter',{call:(action,value)=>ipcRenderer.invoke('desk',action,value),window:cmd=>ipcRenderer.send('window',cmd),closing:handler=>ipcRenderer.on('closing',()=>handler())})
