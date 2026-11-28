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
