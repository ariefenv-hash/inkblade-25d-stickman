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

## MD3E 主题改造（与实验田同源）

用户指令：「把它的主题风格也改成 md3e，内容组件依旧使用实验田」。本轮只改**外壳主题层**，2.5D 骨骼战斗内容与存档数据零改动。

- **组件来源**：`src/drop-in/` = `md3e-try/drop-in` 第 43 轮自包含包整目录复制（44 文件，含 `aosp/dynamicColor.ts` / `monetStyleSpec.ts` 与 sandtrix-vite 第 11 轮逐位同源，sha256 `656c9557…` / `64c7f5aa…`）。包内零依赖自检 `node src/drop-in/verify.mjs` 保持全绿。
- **主题层**：`src/theme/md3e.ts` 复用 drop-in 的 `buildM3Theme` 派生 HCT 色板，10 种配色 + 6 颗种子色 + 明暗 + 舞台浓度，偏好存 localStorage；`src/theme/ripple.ts` 从 CSS 令牌即时生成组件涟漪参数。
- **图片取色**：`src/theme/imagePalette.ts` 把上传图片降采样成 RGBA 后直接调用 drop-in 的 `extractWallpaperSeeds`（QuantizerWsmeans + Score.score，与 AOSP 壁纸取色同口径），得到候选种子，点选即应用为主色。纯本地 canvas 读取，不上传、不落盘。
- **重映射层**：`src/index.css` 在 `@import "tailwindcss"` 之后以 unlayered 规则把归档源码里的 115 个固定色类桥接到 `--m3-*`（脚本 `scripts/gen_m3e_css.py` 从源码实际用类生成，产物 `scripts/m3e-remap-generated.css`），因此无需逐行改 11k 行游戏代码。`.panel-obsidian` / `.keycap` / `.font-display` / 滚动条一并改为 M3E 形状与字体栈；M3E 语义类 `.m3-filled-btn` / `.m3-tonal-btn` / `.m3-card` / `.m3-chip` 供外壳使用（全圆角按钮、28dp 大圆角容器、状态层 color-mix）。
- **组件接线**：`Md3eThemePanel`（AospRippleSurface 变体 chip / AospExpressiveSwitch 明暗 / AospExpressiveSlider 舞台浓度 / 官方 Material Symbols 图标）、App 主 CTA 与「快速出战」、ModeCard CTA、以及 `GameArena` 暂停面板 3 个设置开关与「继续战斗」。
- **进场加载态**：`M3LoadingIndicator` 不在主界面陈列，只在切到需要初始化的场景时由 `SceneLoadingOverlay` 显示（等字体资源 + 两帧绘制 + 最短一拍，对应 show()/hide() 语义），完成后自行消失；主界面只留玩家用得到的设置项，不写组件来源与实现清单。
- **保留不动**：`src/game/` 全部引擎与数据、`FighterPreviewCanvas` / `AmbientInkCanvas`、三张水墨舞台图（由 M3E scrim 覆盖后承接主题色，浓度可调）、职业色 / 血条 / 评级渐变等内容语义色、键位说明与存档系统、CI 部署适配逻辑。
- **验证**：`npm run lint`（tsc 0 错）· `npm run verify` · `vite build --base=./` · Playwright `scripts/verify_md3e.cjs` **28 断言全绿**（主题令牌 / 10 变体 / 明暗 / 种子 / 滑块 / 主界面无常驻加载器且无清单文案 / 图片取色候选与点选 / 进场加载态出现并自行消失 / 28px 圆角 / 重映射生效 / 职业页与竞技场 canvas 可达 / 3 个竞技场开关 / 零 JS 错误）。
