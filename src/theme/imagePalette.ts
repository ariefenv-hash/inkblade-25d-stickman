/* 上传图片 → 主题色分析（纯本地，不上传、不落盘）
 * 真源：实验田 drop-in/aosp/dynamicColor.ts 的 extractWallpaperSeeds
 *       = QuantizerWsmeans(64) + Score.score() 的精确 MCU 实现
 *       （同文件 scoreWallpaperColors / quantizeWsmeans），
 *       与 AOSP SystemUI Monet 壁纸取色同口径。
 * 本文件只做「图片 → 降采样 RGBA」的桥接，不重新实现取色算法。 */
import { extractWallpaperSeeds, Hct, argbFromHex } from '../drop-in/aosp/dynamicColor';

export interface ImageSeedAnalysis {
  seeds: { hex: string; chroma: number; tone: number }[];
  dominant: string;
  sampled: number;
}

/** createImageBitmap → canvas 降采样 → MCU 量化打分 → 候选种子 */
export async function analyzeImageFile(file: File | Blob): Promise<ImageSeedAnalysis> {
  const bmp = await createImageBitmap(file);
  try {
    const side = 96;
    const cv = document.createElement('canvas');
    cv.width = side;
    cv.height = side;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('canvas 2d 不可用');
    ctx.drawImage(bmp, 0, 0, side, side);
    const data = ctx.getImageData(0, 0, side, side).data;

    const hexes = extractWallpaperSeeds(data, 5);
    const seeds = hexes.map((hex) => {
      const hct = Hct.fromInt(argbFromHex(hex));
      return { hex, chroma: hct.chroma, tone: hct.tone };
    });
    return {
      seeds,
      dominant: seeds[0]?.hex ?? '#6750A4',
      sampled: side * side,
    };
  } finally {
    bmp.close();
  }
}
