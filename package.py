from pathlib import Path
import ctypes as C,ctypes.wintypes as W,struct,shutil,sys,zipfile,hashlib,json
root=Path(__file__).resolve().parent
dest=root/'dist'
dest.mkdir(exist_ok=True)
version=json.loads((root/'src/package.json').read_text('utf8'))['version']
out=dest/('猎人档案-'+version)
def icon(exe):
 b=(root/'Hunter.ico').read_bytes()
 nr=int.from_bytes(b[4:6],'little')
 k=C.WinDLL('kernel32',use_last_error=True)
 k.BeginUpdateResourceW.argtypes=[W.LPCWSTR,W.BOOL]
 k.BeginUpdateResourceW.restype=W.HANDLE
 k.UpdateResourceW.argtypes=[W.HANDLE,C.c_void_p,C.c_void_p,W.WORD,C.c_void_p,W.DWORD]
 k.UpdateResourceW.restype=W.BOOL
 k.EndUpdateResourceW.argtypes=[W.HANDLE,W.BOOL]
 k.EndUpdateResourceW.restype=W.BOOL
 h=k.BeginUpdateResourceW(str(exe),False)
 if not h:raise C.WinError(C.get_last_error())
 def add(t,num,lang,payload):
  arr=C.create_string_buffer(payload)
  if not k.UpdateResourceW(h,t,num,lang,arr,len(payload)):raise C.WinError(C.get_last_error())
 try:
  group=b[:6]
  for i in range(nr):
   j=6+i*16
   sz,offset=struct.unpack_from('<II',b,j+8)
   add(3,i+200,1033,b[offset:offset+sz])
   group+=b[j:j+12]+struct.pack('<H',i+200)
  add(14,1,1033,group)
 except:
  k.EndUpdateResourceW(h,True);raise
 if not k.EndUpdateResourceW(h,False):raise C.WinError(C.get_last_error())
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def build():
 if not (root/'runtime/electron.exe').is_file():raise SystemExit('请先运行 setup.py。')
 if out.exists():raise SystemExit('成品目录已存在。重新构建前请移走该版本输出目录。')
 out.mkdir()
 for p in (root/'runtime').rglob('*'):
  if not p.is_file() or p.name=='default_app.asar':continue
  path=out/p.relative_to(root/'runtime')
  if p.name=='electron.exe':path=out/'猎人档案.exe'
  path.parent.mkdir(parents=True,exist_ok=True)
  shutil.copy2(p,path)
 icon(out/'猎人档案.exe')
 app=out/'resources/app'
 shutil.copytree(root/'src',app,dirs_exist_ok=True)
 shutil.copy2(root/'readme.txt',out/'使用说明.txt')
 assert all(digest(p)==digest(app/p.name) for p in (root/'src').iterdir() if p.is_file())
 assert not (app/'before.bin').exists() and not list(app.glob('*.bin'))
 print('成品',out,len(list(out.rglob('*'))),'个条目')
def archive():
 arc=dest/f'HunterArchive-{version}-Windows-x64.zip'
 with zipfile.ZipFile(arc,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=4) as z:
  for p in sorted(out.rglob('*')):
   if p.is_file():z.write(p,p.relative_to(dest))
 with zipfile.ZipFile(arc) as z:
  assert z.testzip() is None
  assert f'猎人档案-{version}/猎人档案.exe' in z.namelist()
  assert set(z.namelist())=={p.relative_to(dest).as_posix() for p in out.rglob('*') if p.is_file()}
 print('压缩包复核通过',arc.stat().st_size,digest(arc))
if __name__=='__main__':
 build()
 archive()
