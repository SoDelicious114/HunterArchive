const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('hunter',{progress:handler=>ipcRenderer.on('updateProgress',(_,n)=>handler(n)),call:(action,value)=>ipcRenderer.invoke('desk',action,value),window:cmd=>ipcRenderer.send('window',cmd),closing:handler=>ipcRenderer.on('closing',()=>handler())})
