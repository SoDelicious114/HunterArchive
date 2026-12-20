# 猎人档案 · HunterArchive

[**下载 1.6.3 Windows x64 便携版**](https://github.com/SoDelicious114/HunterArchive/releases/download/v1.6.3/HunterArchive-1.6.3-Windows-x64.zip)　·　[版本说明与校验值](https://github.com/SoDelicious114/HunterArchive/releases/tag/v1.6.3)　·　[使用手册](readme.txt)

《怪物猎人：荒野》Steam 版中文存档工具，适用于 Windows x64。可以在写入前检查更改、备份本地进度，并在需要时还原。

## 下载与使用

在仓库的 **Releases** 打开 **v1.6.3**，下载 **HunterArchive-1.6.3-Windows-x64.zip**。完整解压后运行 `猎人档案.exe`，保留同目录的运行库、`resources` 和 `locales`。程序未做代码签名。GitHub 自动生成的 Source code 压缩包仅供开发使用。

1. 退出游戏并等待 Steam 云同步结束。先独立备份整个 `win64_save` 文件夹。
2. 1.6.3 启动时自动检索本机 Steam 各账号的三个角色槽位。只有一个目录且仅有一名猎人时自动进入概览，多角色时从「所有角色」按账号和槽位选择。1.6.2 及更早版本遇到多个账号时，请手动选择 `Steam/userdata/<账号>/2246340/remote/win64_save`。
3. 确认猎人、角色槽和存档路径。编辑后按 **Ctrl + S** 检查清单，确认后点「备份并保存」。
4. 调整后先核对本地进度。遇到游戏更新、读取失败或同步冲突时，请保留原始存档和备份。

[详细使用说明](readme.txt) 包含导入、校准调合指令、备份还原和各功能的适用范围。

### 1.6.3 的角色检索与路径

「所有角色」按存档目录分组，显示 Steam 数字账号、路径、最近存档时间、槽位、角色名、HR 和随从。可用 Ctrl + F 搜索，或点「重新检索」刷新结果。未命中时可按页面上的路径提示选择目录。手动添加的目录仅在本次运行中保留。

「猎人概览」「角色槽位」和「设置与存档」均可复制当前路径或打开文件夹。检索只读，切换前要先保存或撤销更改。同名角色请核对账号和槽位。

## 在软件里更新

从 1.6.1 开始，打开 **设置与存档 → 检查更新**，阅读版本说明，再点 **下载并校验 → 立即重启**。更新无需登录 GitHub，也不需要加载存档。更新只在手动检查时访问 GitHub，未保存的修改需要先处理。

- **正在使用 1.6 或更早版本**　请先完整解压一次 1.6.3 便携包并运行新版程序。早期版本没有内置更新入口。
- **1.6.1 能查到更新但无法下载**　请在浏览器下载最新的完整 ZIP。1.6.2 优先使用 Windows 系统网络设置，并核对更新缓存是否与本次签名包一致。
- **从 1.6.1 开始**　同一运行库下只需下载签名应用包，软件会检查 GitHub 返回的 SHA-256 和内置公钥对应的 Ed25519 签名。请勿手动运行 `.hau` 文件。
- **启动与回退**　更新版本按程序所在路径分别保存在 `%LOCALAPPDATA%\HunterArchive\versions`。新版界面成功启动后才正式启用。可以在设置中恢复随附版本。更换程序路径或升级运行库时，请使用完整便携包。

## 能做什么

| 页面 | 主要功能 |
| --- | --- |
| 猎人概览与角色槽位 | 修改名称、猎人等级点数、游戏时长，选择和复制角色槽 |
| 狩猎记录与荣誉 | 任务次数、狩猎和捕获记录、尺寸与金冠、勋章、称号、猎人档案样式 |
| 物品与装备 | 整理道具和装饰品、管理常规幻化、制作装备、调整已支持的词条 |
| 狩猎配置 | 管理装备预设、道具预设、快捷轮盘与自动调合 |
| 造型图鉴 | 查看本地捏脸资料、关联实拍图、按分享码查找公开配图 |
| 备份与还原 | 保存前校验和备份、回读验证、从备份恢复 |

### 1.6 的预设整理

三个预设页面都能新建、复制、改名、删除、移动到空槽、交换、插入、拖动排序和紧排。删除只清除预设。交流、校准及无法识别的特殊轮盘保留原位。

- 编辑或移动时自动核对库存。也可以点「补缺」扫描一类或全部三类。
- 同种物品跨套取最高需求，先扣已有库存与随身数量。轮盘道具、弹药与已校准的调合材料按一次携带上限计算。
- 选装备时切换到「未持有 · 自动补齐」可添加常规实物。无法还原的原始随机词条会提示跳过。
- 保存前可展开槽位明细，检查新增的装备和物品，或撤销更改。

## 数据与兼容性

常规存档编辑在本机完成。主动使用「查公开配图」时会把输入的分享码发送给 GamerTW。请勿在公开问题中上传个人存档、备份、Steam 账号或含个人路径的完整截图。

这是非官方工具，与 CAPCOM 和 Valve 无从属关系。游戏版本、DLC、联机规则与云同步可能影响使用。不能保证所有游戏版本都接受编辑结果。请遵守游戏及平台规则。

## 从源码构建

需要 Windows x64、Python 3.10 或更高版本和 [Electron 43.3.0](https://github.com/electron/electron/releases/tag/v43.3.0) 的 `electron-v43.3.0-win32-x64.zip`。在干净的项目目录执行以下命令。准备脚本会核对运行库的 SHA-256。

```powershell
python setup.py "D:\Downloads\electron-v43.3.0-win32-x64.zip"
python package.py
```

产物位于 `dist/`。重新打包前请先移走原来的 `dist/`。仅在需要重新展开运行库时移走 `runtime/`。在已准备运行库的目录执行 `runtime\electron.exe src` 可运行源码。测试可用 Node.js 22 或更高版本运行 `node --test tests/public.cjs tests/update.cjs`，不需要游戏存档。

[维护者发版流程](PUBLISHING.md) 说明了兼容的更新包格式、签名和发布顺序。

## 致谢

运行时采用 [Electron](https://github.com/electron/electron)。图标来自 [Lucide](https://lucide.dev/)，见 [随附许可](src/LUCIDE-LICENSE.txt)。首页插画由 AI 生成。

游戏数据索引参考 [MHWS-in-json](https://github.com/dzxrly/MHWS-in-json)。存档字段与封装参考 [ree-save-editor](https://github.com/kvasszn/ree-save-editor)、[universal-save-editor](https://github.com/Lucasifium/universal-save-editor) 和 [MandarinJuice](https://github.com/mi5hmash/MandarinJuice)。游戏名称和相关素材的权利归各自权利人所有。
