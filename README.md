# 墨影玄刃 · 2.5D 火柴人格斗

水墨武侠风 2.5D 骨骼动画火柴人格斗游戏源码归档（Vite + React 19 + TypeScript）。
支持流畅连招、本地双人对战、四大职业、五关主线闯关、无限试炼及多槽位存档。

## 归档说明

来源：`inkblade_25d_stickman.zip`（上传时后缀改为 `.txt`，已改回并原样解压）。
除下列文件外，其余 **29 个文件字节级原样保留，未做任何内容修改**。

已排除的模板文件（AI Studio 脚手架残留，与游戏本体无关）：

| 文件 | 原因 |
|---|---|
| `metadata.json` | AI Studio 小程序元数据 / `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` 声明 |
| `.env.example` | AI Studio 运行时注入的 `GEMINI_API_KEY` / `APP_URL` 占位模板 |

## 本地运行

```bash
bun install   # 或 npm install
bun run dev   # 或 npm run dev
bun run build
```

保留文件里仍带有脚手架痕迹（`package.json` 的 `name: react-example` 与全栈模板依赖、
`vite.config.ts` 的 AI Studio HMR 注释、`index.html` 的 Google Fonts 外链），
按归档要求未改动，需要清理时单独说明即可。

## Pages 部署

线上：https://ariefenv-hash.github.io/inkblade-25d-stickman/

数据源 `gh-pages / root`（legacy），由 `.github/workflows/deploy-pages.yml` 在 push 到 main 时自动 `vite build --base=./` 后同步 `dist/`，也可在 Actions 手动触发。

部署期只在 **dist 副本** 做三处适配，仓库源码保持归档原样：

1. `--base=./`：产物资源改为相对路径，适配 Pages 项目子路径。
2. 源码把三张背景图写成硬编码 `/src/assets/images/...`，Vite 不会打包这种字符串，且绝对路径在子路径下会指向域名根 —— 因此在 CI 里把图片复制到 `dist/src/assets/images/` 并把 HTML/JS 中的该前缀改为 `./src/assets/images/`。
3. Google Fonts 的阻塞式 `<link rel="stylesheet">` 改为 `media="print" onload="this.media='all'"` 非阻塞加载，字体仍会加载，但网络挂起时不再挡住首屏。

另加 `.nojekyll` 防止下划线目录被 Jekyll 过滤。
