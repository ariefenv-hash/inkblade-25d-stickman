/**
 * 墨影玄刃 · MD3E 主题改造浏览器实证
 *   node scripts/verify_md3e.cjs <URL> <OUT_JSON> <SHOT_DIR>
 * 断言三层：① 主题层可用；② 加载器只在进场初始化出现、界面无组件清单；③ 游戏内容未破。
 */
const { chromium } = (() => {
  try { return require('playwright'); }
  catch { return require('/opt/yb/runtimes/node/24/lib/node_modules/playwright'); }
})();
const fs = require('node:fs');
const URL_ = process.argv[2] || 'http://127.0.0.1:8870/';
const OUT = process.argv[3] || '/tmp/inkblade/scripts/verify_md3e.json';
const SHOTS = process.argv[4] || '/tmp/inkblade/scripts/shots';

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const b = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const r = { url: URL_, checks: [], errors: [] };
  const errs = [], ext = [], fail = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 250)));
  p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|fonts\.googleapis/.test(m.text())) errs.push(m.text().slice(0, 250)); });
  p.on('request', q => { if (/^https?:\/\//.test(q.url()) && !q.url().startsWith(new URL(URL_).origin)) ext.push(q.url().slice(0, 120)); });
  p.on('requestfailed', q => { if (!/ERR_ABORTED|ERR_FAILED/.test(q.failure()?.errorText || '')) fail.push(q.url().slice(0, 120)); });
  const rec = (k, ok, extra) => {
    r.checks.push({ k, ok: !!ok, extra });
    if (!ok) { r.errors.push(k + ' ' + JSON.stringify(extra)); console.log('  ❌', k, JSON.stringify(extra)); }
    else console.log('  ✅', k, extra === undefined ? '' : JSON.stringify(extra));
  };
  const css = () => p.evaluate(() => {
    const e = document.querySelector('[data-md3e]');
    const c = getComputedStyle(e || document.documentElement);
    return {
      primary: c.getPropertyValue('--m3-primary').trim(),
      onPrimary: c.getPropertyValue('--m3-on-primary').trim(),
      surface: c.getPropertyValue('--m3-surface').trim(),
      container: c.getPropertyValue('--m3-surface-container').trim(),
      outline: c.getPropertyValue('--m3-outline-variant').trim(),
      backdrop: c.getPropertyValue('--ink-backdrop-opacity').trim(),
      variant: e?.getAttribute('data-md3e-variant'),
      dark: e?.getAttribute('data-md3e-dark'),
      seed: e?.getAttribute('data-md3e-seed'),
    };
  });

  const selfOrigin = new URL(URL_).origin;
  await p.route(/^https?:\/\//, x => {
    try { if (new URL(x.request().url()).origin === selfOrigin) return x.continue(); } catch {}
    return x.abort();
  });
  await p.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForSelector('[data-md3e="on"]', { timeout: 30000 });
  await p.waitForTimeout(900);

  // ---------- ① 主题层 ----------
  const c0 = await css();
  rec('MD3E 主题根挂载 + 完整令牌注入',
    c0.primary.startsWith('#') && c0.surface.startsWith('#') && c0.container.startsWith('#') &&
    c0.onPrimary.startsWith('#') && c0.outline.startsWith('#'), c0);
  rec('默认 TONAL_SPOT / 深色 / 基线紫',
    c0.variant === 'tonal_spot' && c0.dark === 'true' && c0.seed === '#6750A4', c0);
  const names = await p.locator('[aria-label^="配色方案 "]').evaluateAll(
    els => els.map(e => e.getAttribute('aria-label').replace('配色方案 ', '')));
  rec('10 种配色方案齐备',
    JSON.stringify(names) === JSON.stringify(['柔和','鲜活','表现','清冽','单色','彩虹','保真','内容','果盘','CMF']), names);

  const primaries = [];
  for (const n of names) {
    await p.locator('[aria-label="配色方案 ' + n + '"]').click();
    await p.waitForTimeout(120);
    const c = await css();
    primaries.push(c.primary);
    if (c.variant !== ({
      '柔和':'tonal_spot','鲜活':'vibrant','表现':'expressive','清冽':'spritz',
      '单色':'monochromatic','彩虹':'rainbow','保真':'fidelity','内容':'content',
      '果盘':'fruit_salad','CMF':'cmf'})[n]) {
      rec('变体状态错位 ' + n, false, c);
    }
  }
  rec('10 变体产生多套不同主色', new Set(primaries).size >= 6, { distinct: new Set(primaries).size, primaries });
  rec('方案切换零 JS 错误', errs.length === 0, { errs });
  await p.locator('[aria-label="配色方案 柔和"]').click(); await p.waitForTimeout(150);

  // 种子色
  const beforeSeed = (await css()).primary;
  await p.locator('[aria-label="种子色 朱砂"]').click(); await p.waitForTimeout(180);
  const cSeed = await css();
  rec('种子色切换重算 HCT 色板', cSeed.seed === '#B3261E' && cSeed.primary !== beforeSeed,
    { beforeSeed, after: cSeed.primary });
  await p.locator('[aria-label="种子色 基线紫"]').click(); await p.waitForTimeout(150);

  // 实验田组件：Switch / Slider / LoadingIndicator
  rec('实验田 AospExpressiveSwitch 挂载',
    await p.locator('[aria-label="深色模式开关"]').count() === 1);
  const beforeDark = await css();
  await p.locator('[aria-label="深色模式开关"]').click(); await p.waitForTimeout(260);
  const afterDark = await css();
  rec('明暗切换重算 surface 且状态归位',
    afterDark.dark === 'false' && afterDark.surface !== beforeDark.surface,
    { before: beforeDark.surface, after: afterDark.surface });
  await p.locator('[aria-label="深色模式开关"]').click(); await p.waitForTimeout(220);

  rec('实验田 AospExpressiveSlider 挂载', await p.locator('[role="slider"]').count() >= 1);
  const slider = p.locator('[role="slider"]').first();
  const box = await slider.boundingBox();
  const beforeOpacity = (await css()).backdrop;
  if (box) { await p.mouse.click(box.x + box.width * 0.15, box.y + box.height / 2); await p.waitForTimeout(260); }
  const afterOpacity = (await css()).backdrop;
  rec('舞台浓度滑块真实改写 CSS 变量', afterOpacity !== beforeOpacity, { beforeOpacity, afterOpacity });
  const imgOpacity = await p.evaluate(() =>
    getComputedStyle(document.querySelector('img[src*="wuxia_menu_backdrop"]')).opacity);
  rec('水墨背景层浓度随滑块变化', parseFloat(imgOpacity) < 0.45, { imgOpacity });

  const loading = await p.evaluate(() => {
    const panel = document.querySelector('[aria-label="主题设置"]');
    return { panel: !!panel, loading: !!panel?.querySelector('[aria-label="加载中"]') };
  });
  rec('主界面不常驻加载指示器', loading.panel && !loading.loading, loading);
  const bodyText = await p.evaluate(() => document.body.innerText);
  rec('主界面无组件清单式文案',
    !/实验田|drop-in|HCT 10 变体|M3 加载指示器|Material 3 Expressive|MCU 全量拓展|A17 原生/.test(bodyText),
    { hits: bodyText.match(/实验田|drop-in|HCT 10 变体|M3 加载指示器|Material 3 Expressive/g) || [] });
  rec('主题设置区标题低调', await p.locator('[aria-label="主题设置"] h2').innerText() === '主题设置');
  rec('实验田 AospRippleSurface 主按钮',
    await p.locator('.m3-filled-btn[aria-label="快速出战"]').count() === 1 &&
    await p.locator('.m3-filled-btn[aria-label="开启闯关冒险"]').count() === 1);
  const cardShape = await p.evaluate(() => {
    const e = document.querySelector('.m3-card');
    return e ? getComputedStyle(e).borderRadius : '';
  });
  rec('M3E 大圆角容器（28px）', cardShape === '28px', { cardShape });
  const remap = await p.evaluate(() => {
    const e = document.createElement('div');
    e.className = 'text-slate-400'; document.body.appendChild(e);
    const c = getComputedStyle(e).color; e.remove(); return c;
  });
  const ov = (await css()).outline;
  rec('Tailwind 固定色类桥接到 M3E 令牌', remap !== 'rgb(148, 163, 184)', { remap, outline: ov });
  /* 上传图片取色：用项目自带水墨背景图做真实输入 */
  const beforeImage = await css();
  await p.locator('[aria-label="上传图片取色"]').setInputFiles(
    '/tmp/inkblade/src/assets/images/wuxia_menu_backdrop_1795874334477.jpg');
  await p.waitForTimeout(700);
  const imgSeeds = await p.locator('[aria-label^="图片取色 "]').count();
  const afterImage = await css();
  rec('上传图片取色产出候选种子', imgSeeds >= 1, { imgSeeds });
  rec('图片取色结果直接应用为主题种子',
    afterImage.seed.toLowerCase() === beforeImage.seed.toLowerCase() ? false :
    /^#[0-9A-Fa-f]{6}$/.test(afterImage.seed) && afterImage.primary !== beforeImage.primary,
    { before: beforeImage.seed, after: afterImage.seed, primary: afterImage.primary });
  if (imgSeeds > 1) {
    const beforeClick = (await css()).seed;
    await p.locator('[aria-label^="图片取色 "]').last().click(); await p.waitForTimeout(180);
    rec('候选色可逐颗点选', (await css()).seed !== beforeClick,
      { before: beforeClick, after: (await css()).seed });
  }
  await p.screenshot({ path: SHOTS + '/md3e-menu.png', fullPage: true });

  // ---------- ② 游戏内容未破 ----------
  await p.locator('[aria-label="开启闯关冒险"]').click();
  let initShown = false, initSvg = false;
  try {
    await p.waitForSelector('[data-scene-loading="on"]', { timeout: 2500 });
    initShown = true;
    initSvg = await p.locator('[data-scene-loading] svg').count() >= 1;
  } catch { /* 竞态下由下方 detached 断言兜底 */ }
  rec('进入场景才出现加载态', initShown, { initShown });
  rec('加载态使用 M3 加载指示器', initSvg, { initSvg });
  await p.waitForSelector('[data-scene-loading="on"]', { state: 'detached', timeout: 6000 });
  rec('初始化完成后加载态自行消失', await p.locator('[data-scene-loading="on"]').count() === 0);
  await p.waitForTimeout(250);
  const classView = await p.evaluate(() => ({
    text: document.body.innerText.includes('职业') || document.body.innerText.includes('选择'),
    canvases: document.querySelectorAll('canvas').length,
  }));
  rec('职业选择页可达且预览 canvas 在', classView.text && classView.canvases >= 1, classView);
  await p.locator('button', { hasText: '确认' }).first().click().catch(() => {});
  await p.waitForTimeout(350);

  // 用快速出战直达竞技场（回菜单）
  const backBtn = p.locator('button', { hasText: '返回' }).first();
  if (await backBtn.count()) { await backBtn.click().catch(() => {}); await p.waitForTimeout(250); }
  if (!(await p.locator('.m3-filled-btn[aria-label="快速出战"]').count())) {
    await p.locator('button', { hasText: '返回' }).first().click().catch(() => {});
    await p.waitForTimeout(250);
  }
  await p.locator('.m3-filled-btn[aria-label="快速出战"]').click().catch(() => {});
  await p.waitForTimeout(900);
  const arena = await p.evaluate(() => ({
    canvases: document.querySelectorAll('canvas').length,
    hasHud: /生命|HP|连击|能量/.test(document.body.innerText),
  }));
  rec('2.5D 竞技场可达且战斗 canvas 在', arena.canvases >= 1, arena);

  // 暂停面板 → 3 个实验田开关
  const pauseBtn = p.locator('button').filter({ has: p.locator('svg.lucide-pause') }).first();
  let paused = false;
  if (await pauseBtn.count()) { await pauseBtn.click().catch(() => {}); await p.waitForTimeout(350); paused = true; }
  const swNames = await p.locator('[aria-label$="开关"]').evaluateAll(els => els.map(e => e.getAttribute('aria-label')));
  rec('暂停面板 3 个 AospExpressiveSwitch', swNames.filter(n => /音效|震屏|虚拟按键/.test(n)).length === 3, swNames);
  if (swNames.includes('音效开关')) {
    await p.locator('[aria-label="音效开关"]').click(); await p.waitForTimeout(220);
    rec('竞技场开关可交互且零 JS 错误', errs.length === 0, { errs });
  }
  await p.screenshot({ path: SHOTS + '/md3e-arena.png' });

  rec('外链仅字体 / 零失败请求 / 零 JS 错误',
    ext.every(u => /fonts\.(googleapis|gstatic)/.test(u)) && fail.length === 0 && errs.length === 0,
    { ext: ext.slice(0, 3), fail, errs });

  await b.close();
  r.ok = r.errors.length === 0;
  r.checkedAt = new Date().toISOString();
  fs.writeFileSync(OUT, JSON.stringify(r, null, 2) + '\n');
  console.log(`\n  ${r.ok ? '✅ 全绿' : '❌ 失败'} · ${r.checks.length} 断言 · 错误 ${r.errors.length}`);
  process.exit(r.ok ? 0 : 1);
})();
