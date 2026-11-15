# Harness Hub 软件版(Windows 桌面窗口)

同一个后端,多一层 Electron 壳:双击 `HarnessHub.exe` 打开 1440×900 的桌面窗口,
不用浏览器、不用装 Node。

## 组成

```text
desktop/
├─ main.js          Electron 主进程:起包内 node.exe → 等 /api/health → 开窗;关窗时优雅关停
├─ launcher.cs      10 KB 启动器:--no-sandbox、SetErrorMode、设 HH_ERROR_MODE=1
└─ assets/          icon.png(窗口图标)、icon.ico(exe / 安装器图标)
```

启动链路:

```text
HarnessHub.exe(启动器, C# 编译)
  └─ HarnessHubCore.exe(Electron 43, --no-sandbox)
       ├─ resources/app/main.js
       ├─ node.exe dist/web/server/src/index.js   (随机端口, 数据在 <安装目录>\data)
       └─ 窗口 http://127.0.0.1:<端口>/
```

## 构建

在仓库根目录:

```powershell
npm run pack                                   # 只打桌面版
npm run pack -- --installer --zip              # 额外产出 NSIS 安装器与 zip
npm run pack -- --installer --sign=<证书指纹> --zip   # 自签名两个 exe 与安装器
```

产物默认写到仓库**同级**的 `desktop/`(可用 `HH_PACK_DIR` 覆盖):

```text
desktop/
├─ HarnessHub.exe      启动器
├─ HarnessHubCore.exe  Electron 内核(带图标)
├─ node.exe
├─ resources/app/      main.js + icon.png
├─ dist/               后端(dist/web/server)
├─ web/ui/dist/        前端
└─ data/               首次运行自动创建(数据库 / home / 工作区 / 日志)
```

重打包只替换程序文件,`data/` 保留。

### 依赖

- Electron 的 `win32-x64` zip: 默认从 `%LOCALAPPDATA%\electron\Cache` 里取, 不联网;
  也可以用 `HH_ELECTRON_ZIP` 指定路径。
- NSIS 3.10(要打安装器时): 放在 `dev/.local/tools/nsis/*/Bin/makensis.exe`,
  或用 `HH_MAKENSIS` 指定; 没有就跳过安装器。
- rcedit(可选): 用来写 exe 的图标与版本串; 没有只告警。
- 自签名证书(可选): `Cert:\CurrentUser\My` 里选一张代码签名证书, 把指纹传给 `--sign=`。

## 运行与卸载

- 双击 `HarnessHub.exe`。首次启动会在安装目录建 `data\`, 并生成 3 个示例执行配置。
- 关窗时若还有任务在跑, 会弹原生确认框;确认后先发 `close-intent`,6 秒不退才 `taskkill /T /F`。
- 数据全部在 `<安装目录>\data\`(数据库、私有 home、工作区、诊断日志、归档):
  临时文件走 `data\tmp`,崩溃转储在 `data\electron\Crashpad`。
- 卸载只删程序文件,保留 `data\`;如果安装时勾了「快捷方式」,卸载会一并清掉。
- zip 绿色版不带 `Uninstall.exe`,所以不会写「应用和功能」里的卸载项。

## 两个已知坑

1. **必须经过启动器**。直接双击 `HarnessHubCore.exe` 可能因沙箱初始化失败闪退;
   启动器会补 `--no-sandbox` 并压掉 Windows 硬错误弹窗。
2. **不要在工作区内验证安装器/绿色包**。在 `D:\...` 这类用户目录下直接运行 exe 会拿到
   低完整性令牌(HKCU 只读),导致 NSIS 写卸载键失败、`reg.exe` 报拒绝访问。
   把 exe 复制到 `%TEMP%` 再验证才是真实行为。
