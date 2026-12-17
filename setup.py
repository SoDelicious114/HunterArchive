"""Prepare the verified Windows x64 Electron runtime for HunterArchive."""
from pathlib import Path
import hashlib
import sys
import zipfile

root = Path(__file__).resolve().parent
expected = '18528bedc6a9b04bdc5efb7b803cbc3cb0e5ea6415d54046e23d464d89a00da9'
name = 'electron-v43.3.0-win32-x64.zip'
archive = Path(sys.argv[1]) if len(sys.argv) > 1 else root / name
if not archive.is_file():
    raise SystemExit(f'请从 Electron 官方 v43.3.0 Release 下载 {name}，然后运行 python setup.py 文件路径')
if hashlib.sha256(archive.read_bytes()).hexdigest() != expected:
    raise SystemExit('Electron 压缩包 SHA-256 不符。')
dest = root / 'runtime'
if dest.exists():
    raise SystemExit('runtime 已存在。如需重新准备，请先移走原目录。')
dest.mkdir()
with zipfile.ZipFile(archive) as z:
    for f in z.infolist():
        if not (dest / f.filename).resolve().is_relative_to(dest):
            raise ValueError(f.filename)
        if f.filename.startswith('locales/') and f.filename.split('/')[-1] not in ('en-US.pak', 'zh-CN.pak', 'zh-TW.pak'):
            continue
        if f.filename != 'resources/default_app.asar':
            z.extract(f, dest)
print('Electron 运行库已校验并展开。')
