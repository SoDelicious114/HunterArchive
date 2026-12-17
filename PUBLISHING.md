# 维护者发版流程

普通使用者只需在软件中检查更新。完整构建方法见 [README](README.md)。

## 发布同一运行库的新版

1. 在 `src/package.json` 增加三段式版本号，例如从 `1.6.1` 升到 `1.6.2`。更新使用说明、版本记录、首页下载地址及测试。保持启动器、目录格式和 Electron 运行库兼容。
2. 在已准备好 Electron 43.3.0 的干净目录运行以下命令。使用原始发布密钥的本机加密副本，路径替换为实际路径。

```powershell
node --test tests/public.cjs tests/update.cjs
python package.py
node tools/release.cjs sign "D:\Private\HunterArchive-ed25519.dpapi"
```

3. 在隔离环境测试完整 ZIP 和更新包。检查启动、未保存修改、签名校验、升级、失败回退与恢复随附版。
4. 仅提交可公开的源码和说明。推送主分支和对应的 `vX.Y.Z` 标签。检查版本、签名、公钥和 SHA-256 后，在 SoDelicious114/HunterArchive 发布正式的最新 GitHub Release，附上三个文件。

| 文件 | 用途 |
| --- | --- |
| `HunterArchive-X.Y.Z-Windows-x64.zip` | 首次安装、升级运行库、手动恢复 |
| `HunterArchive-X.Y.Z.hau` | 兼容启动器使用的应用更新包 |
| `SHA256SUMS-X.Y.Z.txt` | 两个文件的公开校验值 |

发布后复查 GitHub 最新正式版本的标签、下载链接、摘要及旧客户端检查结果。不要修改已发布标签或替换同版本附件。

## 密钥和兼容性

- 客户端只内置 Ed25519 公钥。签名工具使用 Windows 当前用户的 DPAPI 保护私钥。私钥文件、个人存档、测试数据、凭据和本机路径都不能提交。保留密钥文件及其 Windows 用户的恢复手段。
- 只有在另建独立分支产品并切换发布仓库时，才考虑另行生成密钥。现有用户无法通过旧公钥验证新密钥签名。不要为常规升级重新初始化密钥。
- 固定启动器从当前便携目录启动。更新包仅承载应用文件。更新启动器、Electron 运行库或更换信任密钥时，发布完整便携包，并提示用户重新解压。此类不兼容版本不要提供旧格式的更新包。
