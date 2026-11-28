# 墨影玄刃 · 2.5D 火柴人格斗

水墨武侠风 2.5D 骨骼动画火柴人格斗游戏源码（Vite + React 19 + TypeScript）。
支持流畅连招、本地双人对战、四大职业、五关主线闯关、无限试炼及多槽位存档。

线上：https://ariefenv-hash.github.io/inkblade-25d-stickman/

## 归档说明

来源：`inkblade_25d_stickman.zip`（上传时后缀改为 `.txt`，已改回并原样解压）。

**已排除的模板文件**（AI Studio 小程序脚手架，与游戏本体无关）：

| 文件 | 原因 |
|---|---|
| `metadata.json` | 小程序元数据 / `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` 声明 |
| `.env.example` | 运行时注入的 `GEMINI_API_KEY` / `APP_URL` 占位模板 |
| `bun.lock` | 模板生成的锁文件，含上述全栈模板依赖的锁定项 |

**已清理的模板痕迹**（保留文件内，不改游戏逻辑）：

- `package.json`：`name: react-example` → 仓库名；移除 `@google/genai` / `express` / `dotenv` / `tsx` / `@types/express` / `esbuild` 六个模板依赖；`clean` 脚本去掉 `server.js`
- `vite.config.ts`：移除 AI Studio 的 `DISABLE_HMR` 注释与整个 `server` 配置块
- `.gitignore`：移除指向已排除文件的 `!.env.example`

**保留**：`index.html` 的 Google Fonts 外链（游戏显示字体，非脚手架；部署时已改为非阻塞加载）、`tsconfig.json`、`src/` 下全部 20 个 TSX/TS 与三张水墨背景图，均未改动。

## 本地运行

```bash
npm install
npm run dev
npm run build
```

`npm run lint` 走 `tsc --noEmit`。

## Pages 部署

数据源 `gh-pages / root`（legacy），由 `.github/workflows/deploy-pages.yml` 在 push 到 main 时自动 `vite build --base=./` 后同步 `dist/`，也可在 Actions 手动触发。

部署期只在 **dist 副本** 做三处适配，仓库源码不回写：

1. `--base=./`：产物资源改为相对路径，适配 Pages 项目子路径。
2. 源码把三张背景图写成硬编码 `/src/assets/images/...`，Vite 不会打包这种字符串，且绝对路径在子路径下会指向域名根 —— 因此在 CI 里把图片复制到 `dist/src/assets/images/` 并把 HTML/JS 中的该前缀改为 `./src/assets/images/`。
3. Google Fonts 的阻塞式 `<link rel="stylesheet">` 改为 `media="print" onload="this.media='all'"` 非阻塞加载，字体仍会加载，但网络挂起时不再挡住首屏。

另加 `.nojekyll` 防止下划线目录被 Jekyll 过滤。
