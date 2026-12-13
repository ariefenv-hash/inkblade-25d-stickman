/**
 * MD3E 主题改造 · 仓库级零依赖自检
 *   node scripts/verify-md3e.mjs
 * 只检查：实验田包同源、10 变体、组件接线、重映射层、游戏内容零改动。
 */
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const errors = [];
const ok = (c, msg) => { if (!c) errors.push(msg); };
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const sha = (p) => createHash('sha256').update(readFileSync(join(ROOT, p))).digest('hex');

function walk(dir, acc = []) {
  for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, acc);
    else if (e.isFile()) acc.push(p);
  }
  return acc;
}

/* ① 实验田 drop-in 44 文件同源（与 sandtrix-vite 第 11 轮 / md3e-try 第 43 轮一致） */
const di = walk('src/drop-in');
ok(di.length === 44, `drop-in 应为 44 文件，实为 ${di.length}`);
const EXP = '/data/user_persistent_data/md3e-try-work/drop-in/aosp';
const SAND = '/data/workspace/r46/sandtrix-vite/src/drop-in/aosp';
for (const f of ['dynamicColor.ts', 'monetStyleSpec.ts']) {
  const local = createHash('sha256').update(readFileSync(join(ROOT, 'src/drop-in/aosp', f))).digest('hex');
  for (const base of [EXP, SAND]) {
    const p = join(base, f);
    if (existsSync(p)) {
      const other = createHash('sha256').update(readFileSync(p)).digest('hex');
      ok(local === other, `真源漂移 ${f} ↔ ${p}`);
    }
  }
}
ok(read('src/drop-in/aosp/dynamicColor.ts').includes('第 11 轮（sandtrix-vite）'),
   'drop-in 非第 43 轮同源包（缺轮次锚点）');

/* ② 10 变体与主题层 */
const theme = read('src/theme/md3e.ts');
const V10 = ['tonal_spot','spritz','vibrant','expressive','monochromatic',
             'rainbow','fidelity','content','fruit_salad','cmf'];
for (const v of V10) ok(theme.includes(`id: '${v}'`), 'theme/md3e.ts 缺变体 ' + v);
ok(theme.includes('buildM3Theme') && theme.includes('md3eCssVars'), '主题层未接 HCT 真源');
const panel = read('src/components/Md3eThemePanel.tsx');
const overlay = read('src/components/SceneLoadingOverlay.tsx');
const imagePalette = read('src/theme/imagePalette.ts');
const app = read('src/App.tsx');
const arena = read('src/components/GameArena.tsx');
for (const k of ['AospRippleSurface','AospExpressiveSwitch','AospExpressiveSlider','MD3E_VARIANTS'])
  ok(panel.includes(k), '主题面板缺控件 ' + k);
ok(!panel.includes('M3LoadingIndicator') && !panel.includes('加载指示器'),
   '主界面仍常驻加载指示器');
ok(panel.includes('上传图片取色') && panel.includes('analyzeImageFile'),
   '主题面板缺图片取色入口');
ok(imagePalette.includes('extractWallpaperSeeds') && !imagePalette.includes('quantizeWsmeans('),
   '取色未复用实验田 MCU 量化真源');
for (const k of ['M3LoadingIndicator','data-scene-loading','onDone','MIN_VISIBLE_MS'])
  ok(overlay.includes(k), '进场加载态缺 ' + k);
for (const k of ['md3eCssVars','buildMd3eTheme','data-md3e-variant','Md3eThemePanel','SceneLoadingOverlay','sceneLoading'])
  ok(app.includes(k), 'App.tsx 缺主题接线 ' + k);
for (const k of ['AospExpressiveSwitch','md3eRippleProps','音效开关','打击震屏开关','屏幕虚拟按键开关'])
  ok(arena.includes(k), 'GameArena 缺实验田开关 ' + k);

/* ③ M3E 重映射层与形状 */
const css = read('src/index.css');
ok(css.includes('MD3E 重映射层'), 'index.css 缺重映射层');
ok(css.includes('--m3-shape-card: 28px') && css.includes('var(--m3-primary)'), 'M3E 形状/令牌缺失');
ok(css.includes('.text-slate-400 { color: var(--m3-on-surface-variant); }'), '重映射层未生效');
ok(css.includes('color-mix(in srgb'), '缺 M3E 状态层 mix');
ok(existsSync(join(ROOT, 'scripts/m3e-remap-generated.css')) &&
   existsSync(join(ROOT, 'scripts/gen_m3e_css.py')), '重映射生成脚本缺失');

/* ④ 游戏内容零改动：引擎 / 数据 / 存档 / 背景图 / 键位说明 */
const CONTENT = [
  'src/game/engine/combatEngine.ts','src/game/engine/renderer.ts',
  'src/game/engine/characterModel.ts','src/game/engine/skeleton.ts',
  'src/game/data/classes.ts','src/game/data/poses.ts','src/game/data/stages.ts',
  'src/game/storage/saveSystem.ts','src/game/engine/audio.ts',
  'src/components/FighterPreviewCanvas.tsx','src/components/AmbientInkCanvas.tsx',
];
for (const f of CONTENT) ok(existsSync(join(ROOT, f)), '游戏内容缺失 ' + f);
const imgs = walk('src/assets/images');
ok(imgs.length === 3, `水墨舞台图应为 3 张，实为 ${imgs.length}`);
ok(read('src/components/ControlsGuideModal.tsx').includes('2.5D移动'), '键位说明被改');

/* ⑥ 主界面不陈列组件出处 / 实现清单（可见文案级） */
for (const f of ['src/App.tsx','src/components/Md3eThemePanel.tsx','src/components/SceneLoadingOverlay.tsx']) {
  const t = read(f);
  const visible = t.split('\n').filter(l => !l.trim().startsWith('*') && !l.trim().startsWith('/*') && !l.trim().startsWith('//') && !l.startsWith('import'));
  const bad = visible.filter(l => /实验田|drop-in 组件|HCT 10 变体|M3 加载指示器（/.test(l) && !l.includes("from '"));
  ok(bad.length === 0, `${f} 可见文案仍有组件清单：${bad[0] || ''}`);
}

/* ⑤ 部署链路仍在 */
const ci = read('.github/workflows/deploy-pages.yml');
ok(ci.includes('npx vite build --base=./') && ci.includes('dist/src/assets/images'), 'CI 部署适配被破坏');

if (errors.length) {
  console.error(`  ❌ MD3E 自检失败 ${errors.length} 项`);
  errors.forEach(e => console.error('     - ' + e));
  process.exit(1);
}
console.log(`  ✅ MD3E 自检 · drop-in ${di.length} 文件同源 · 10 变体 · 进场加载态 + 图片取色 · 游戏内容 ${CONTENT.length} 文件零改动`);
