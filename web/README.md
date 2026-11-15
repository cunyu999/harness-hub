# Harness Hub 网页版

本机后端 + React 前端,用浏览器打开就是一个完整的工作台。适合在开发机上边用边改,
也可以打成绿色包(`npm run pack -- --web`)发给别人。

## 组成

```text
web/
├─ server/src/            后端: node:http 路由、SSE、状态机宿主、适配器装配
│  ├─ index.ts            启动、单实例锁、恢复、关停
│  ├─ http.ts             40 个端点 + 静态文件
│  ├─ config.ts           端口 / 数据目录 / 工作区目录
│  ├─ engine-host.ts      把 packages/core 的 Engine 接起来
│  ├─ homes.ts            私有 home 的择新同步(每回合)
│  ├─ detect.ts           本机 harness 探测与指定文件夹检索
│  └─ runtime-control.ts  关页即停的心跳看门狗
└─ ui/                    前端: Vite + React
   ├─ index.html          首帧主题脚本(?theme= 深链)
   └─ src/
      ├─ App.tsx          侧栏 / 任务栏 / 画布 / 检查器
      ├─ components/      CollabGraph、Dialogs、Panels、PlanPanel…
      └─ lib/             api、store、theme、notify、effects
```

前端构建产物在 `web/ui/dist/`,由后端在 `/` 上静态托管;开发时 Vite 起在 4311,`/api` 代理到 4310。

## 运行

在**仓库根目录**执行(不要在 `web/` 里单独 `npm install`,依赖是工作区共享的):

```powershell
npm install
npm run build        # 后端 -> dist/,前端 -> web/ui/dist/
npm start            # http://127.0.0.1:4310
```

开发模式:

```powershell
npm run build:server; npm run dev:server   # 4310
npm run dev:web                            # 4311,热更新
```

## 数据与端口

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `HH_PORT` | `4310` | 端口(被占用时启动会失败,不会自动换端口) |
| `HH_HOST` | `127.0.0.1` | 只监听本机 |
| `HH_DATA_DIR` | `<仓库>/.local/data` | SQLite 与运行期数据 |
| `HH_HOMES_DIR` | `HH_DATA_DIR` 同级 `homes/` | 各执行配置的私有 home |
| `HH_RUNS_DIR` | `HH_DATA_DIR` 同级 `runs/` | 任务工作区与诊断日志 |
| `HH_EXIT_WITH_UI` | `1` | 关页 2.5s 后停服务;设 `0` 常驻 |
| `HH_SEED_PROFILES` | `1` | 首次启动写入示例执行配置;设 `0` 关闭 |

## 打包成绿色包

```powershell
npm run pack -- --web
```

产物会落在仓库**同级**的 `web/` 目录(可用 `HH_PACK_DIR` 覆盖),里面自带 `node.exe` 与生产依赖,
对方机器不用装 Node;双击 `Start-HarnessHub.vbs` 会用默认浏览器打开。

## 依赖

- Node.js >= 24(`node:sqlite`)
- 至少一个已登录的 harness(Codex / Claude Code / DeepSeek Harness)。执行配置里的「检测本机」
  只会找到 PATH、项目内 `.local/tools/node_modules/.bin`、`%APPDATA%\npm` 里的命令;
  装在别处就用「指定文件夹检索…」选目录。
