/* 进场初始化态：只在切换到一个需要初始化的场景时出现，完成后自行消失。
 * 对应 LoadingIndicator.java 的 show()/hide() 语义；主界面不常驻、不陈列组件。 */
import { useEffect, useState } from 'react';
import { M3LoadingIndicator } from '../drop-in/components/M3LoadingIndicator';
import type { M3ThemeTokens } from '../drop-in/aosp/dynamicColor';

interface SceneLoadingOverlayProps {
  theme: M3ThemeTokens;
  onDone: () => void;
}

const MIN_VISIBLE_MS = 420;
const MAX_WAIT_MS = 2500;

export function SceneLoadingOverlay({ theme, onDone }: SceneLoadingOverlayProps) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let frame = 0;
    const start = performance.now();
    let framesPainted = 0;

    /* 等三件真实的事：字体资源、场景提交后的两帧绘制、最短一拍展示。
     * 超时兜底，任何异常都不会把用户卡在遮罩里。 */
    const fontsReady = document.fonts
      ? document.fonts.ready.then(() => true).catch(() => true)
      : Promise.resolve(true);

    const finish = () => {
      if (cancelled) return;
      setVisible(false);
      onDone();
    };

    const tick = () => {
      if (cancelled) return;
      framesPainted++;
      const elapsed = performance.now() - start;
      if (framesPainted >= 2 && elapsed >= MIN_VISIBLE_MS) {
        fontsReady.then((ready) => {
          if (!cancelled && ready) finish();
          else if (!cancelled) frame = requestAnimationFrame(tick);
        });
        return;
      }
      if (elapsed > MAX_WAIT_MS) { finish(); return; }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => { cancelled = true; cancelAnimationFrame(frame); };
  }, [onDone]);

  if (!visible) return null;
  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-3"
      style={{ background: 'var(--m3-surface)', color: 'var(--m3-on-surface)' }}
      role="status"
      aria-live="polite"
      aria-label="场景初始化中"
      data-scene-loading="on"
    >
      <M3LoadingIndicator theme={theme} running contained indicatorSize={34} containerSize={48} />
      <span className="text-xs" style={{ color: 'var(--m3-on-surface-variant)' }}>
        场景初始化中…
      </span>
    </div>
  );
}
