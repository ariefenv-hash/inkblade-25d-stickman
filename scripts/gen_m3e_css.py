"""从源码实际使用的 Tailwind 颜色类，生成 M3E 变量重映射层（unlayered，优先于 Tailwind utilities）。"""
import re, pathlib, collections
ROOT = pathlib.Path('/tmp/inkblade')
classes = collections.Counter()
for f in (ROOT/'src').rglob('*.tsx'):
    if 'drop-in' in f.parts: continue
    for m in re.findall(r'(?:bg|text|border|fill)-[A-Za-z0-9_./\[\]#%\-]+', f.read_text(encoding='utf8')):
        classes[m] += 1
COLOR = r'(slate|amber|cyan|rose|red|orange|emerald|teal|white|black|transparent|\[#)'
cls = sorted(k for k in classes if re.search(COLOR, k))

def esc(c):
    out = ''
    for ch in c:
        if ch in '[]()#./%': out += '\\' + ch
        elif ch == ',': out += '\\2c '
        else: out += ch
    return out

def alpha(c):
    m = re.search(r'/([0-9.]+|\[[0-9.]+\])$', c)
    if not m: return None
    s = m.group(1).strip('[]')
    try: v = float(s)
    except ValueError: return None
    return v/100 if v > 1 else v

def mix(var, a):
    return f'color-mix(in srgb, {var} {round(a*100)}%, transparent)'

def rule(c):
    base = c.rsplit('/', 1)[0] if alpha(c) is not None else c
    a = alpha(c)
    prop = None; val = None
    # ---- text ----
    if c.startswith('text-'):
        prop = 'color'
        step = (re.search(r'slate-(\d+)', c) or [None, None])[1]
        if step is not None and int(step) <= 300: val = 'var(--m3-on-surface)'
        elif step is not None and int(step) <= 500: val = 'var(--m3-on-surface-variant)'
        elif step is not None and int(step) <= 700: val = 'var(--m3-outline)'
        elif step is not None and int(step) >= 900: val = 'var(--m3-surface)'
        elif c == 'text-white' or c.startswith('text-[#'): val = 'var(--m3-on-surface)'
        elif c.startswith('text-amber'): val = 'var(--m3-primary)'
        elif c.startswith('text-cyan'): val = 'var(--m3-secondary)'
        elif c.startswith('text-rose'): val = 'var(--m3-tertiary)'
        elif c.startswith('text-emerald'): val = 'var(--m3-tertiary)'
        elif c.startswith('text-teal'): val = 'var(--m3-secondary)'
        elif c.startswith('text-orange') or c.startswith('text-red'): val = 'var(--m3-tertiary)'
        if a is not None and val and 'var(' in val and 'color-mix' not in val: val = mix(val, a)
    # ---- border ----
    elif c.startswith('border-'):
        prop = 'border-color'
        if c == 'border-transparent': return None
        if 'white' in c: val = mix('var(--m3-outline)', a if a is not None else 0.12)
        elif 'slate' in c: val = 'var(--m3-outline-variant)'
        elif 'amber' in c: val = mix('var(--m3-primary)', a if a is not None else 0.5)
        elif 'cyan' in c: val = mix('var(--m3-secondary)', a if a is not None else 0.5)
        elif c.startswith('border-rose') or 'emerald' in c: val = mix('var(--m3-tertiary)', a if a is not None else 0.5)
        if a is not None and val and 'color-mix' not in val: val = mix(val, a)
    # ---- fill ----
    elif c.startswith('fill-'):
        prop = 'fill'
        val = 'var(--m3-primary)' if 'amber' in c else 'var(--m3-secondary)'
    # ---- bg ----
    elif c.startswith('bg-'):
        prop = 'background-color'
        if c == 'bg-black/75' or c == 'bg-black/80':
            return f'.{esc(c)} {{ background-color: color-mix(in srgb, var(--m3-surface) 82%, transparent); backdrop-filter: blur(12px); }}\n'
        if 'white' in c: val = mix('var(--m3-on-surface)', a if a is not None else 0.08)
        elif 'slate' in c: val = 'var(--m3-surface-high)'
        elif 'amber' in c: val = mix('var(--m3-primary)', a if a is not None else 0.85)
        elif 'cyan' in c: val = mix('var(--m3-secondary)', a if a is not None else 0.85)
        elif 'emerald' in c: val = mix('var(--m3-tertiary)', a if a is not None else 0.85)
        elif 'rose' in c: val = mix('var(--m3-tertiary)', a if a is not None else 0.85)
        elif c.startswith('bg-[#'):
            # 深色硬编码 → M3E 表面层级（按原值亮度粗分）
            hexv = re.search(r'\[#([0-9a-fA-F]{6})\]', c)
            if hexv:
                h = hexv.group(1); lum = sum(int(h[i:i+2],16) for i in (0,2,4))/3
                surf = 'var(--m3-surface)' if lum < 14 else ('var(--m3-surface-low)' if lum < 22 else 'var(--m3-surface-container)')
                val = mix(surf, 1.0 if a is None else a)
            else: return None
        else: return None
    if prop and val:
        return f'.{esc(c)} {{ {prop}: {val}; }}\n'
    return None

out = ['/* ===== MD3E 重映射层（脚本生成 · 源文件 scripts/gen_m3e_css.py） =====\n'
       ' * 本段在 @import "tailwindcss" 之后、以 unlayered 规则书写，\n'
       ' * 优先级高于 Tailwind 的 utilities layer；把归档源码里的固定色类\n'
       ' * 统一桥接到 --m3-* 设计令牌，无需逐行改 11k 行游戏代码。\n'
       ' * 游戏内职业色 / 血条 / 评级渐变属内容语义色，不在本层改写。\n */\n']
n = 0
for c in cls:
    r = rule(c)
    if r: out.append(r); n += 1
(ROOT/'scripts/m3e-remap-generated.css').write_text(''.join(out), encoding='utf8')
print('  类总数', len(cls), '生成规则', n, '跳过', len(cls)-n)
print('  跳过样例', [c for c in cls if not rule(c)][:20])
