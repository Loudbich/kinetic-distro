/**
 * IMAGE ENCODING — one place where every published image is sized.
 * -----------------------------------------------------------------------------
 * Artwork arrives at whatever size the export dialog produced: 3840px carousel
 * visuals, a 1254px logo shown at 28, a 5000px cover. Copying those verbatim
 * shipped megabytes for pictures the layout draws a few hundred pixels wide.
 *
 * Every asset is served as WebP at a width the design actually uses, and never
 * enlarged — a small source stays small rather than being blown up into a
 * bigger, blurrier file.
 *
 * At its own full width a WebP source is kept untouched when re-encoding it
 * would not pay: that is a second lossy pass over an image already through
 * one, and in a measured case a 202 kB cover came out at 227 kB, larger AND
 * worse. It only keeps the source when the source is genuinely the smaller of
 * the two, because a near-lossless export is not — one arrived at 6 MB and was
 * being served whole as the home page hero.
 *
 * The widths go up to what the source can supply, not to what seems enough. A
 * full-bleed 3840px visual capped at 1920 was being upscaled twofold on any
 * HiDPI desktop, which looks exactly like bad compression and is not.
 *
 * Sources are left untouched. `assets/` remains the archive; only what the site
 * serves is reduced.
 * -----------------------------------------------------------------------------
 */

import { copyFileSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

/**
 * Widths per kind of asset, chosen from how large the layout ever draws them.
 *
 * Several widths mean a srcset: the carousel runs full-bleed, so a phone would
 * otherwise download the same file a 4K display needs. One width means the
 * element is small enough that a second file would cost more in requests than
 * it saves in bytes.
 */
export const PRESETS = {
  /** Full-bleed hero — the only image whose display width really varies. */
  carousel: { widths: [768, 1280, 1920, 2560, 3840], quality: 88 },
  /** Portrait crop for phones; never wider than a large phone at 3x. */
  carouselMobile: { widths: [640, 1080, 1440], quality: 88 },
  /**
   * Drawn at 720px at its largest — the featured record on the home page — and
   * at 480 in the catalogue grid, 325 on a phone. 720 at 2x is 1440 device
   * pixels, so 1000 was being enlarged where it shows biggest; 1500 covers it
   * with room, and the smaller steps keep a phone off the large file.
   */
  cover: { widths: [700, 1000, 1500], quality: 90 },
  /** A column image, never more than ~400px wide. */
  portrait: { widths: [800], quality: 88 },
  /** A video still: drawn at most half the width of a wide screen. */
  videoThumb: { widths: [640, 960, 1280], quality: 86 },
  /** A frame from a film, drawn three to a row at most — ~400px, 960 at 2x. */
  filmFrame: { widths: [480, 960], quality: 80 },
  /** The footer lockup, drawn at 208px. */
  logo: { widths: [640], quality: 92 },
  /** The header mark, drawn at 28px — and the favicon. */
  mark: { widths: [256], quality: 92 },
};

/**
 * Encodes one source into every width of a preset.
 *
 * The widest variant is returned as `primary` and is what `src` should point
 * at, so a browser that ignores srcset still gets a usable file.
 *
 * @returns {Promise<{primary: {url, width, height}, srcset?: string, bytes: number}>}
 */
export async function emit(source, { outDir, publicPath, baseName, preset }) {
  const { widths, quality } = PRESETS[preset];
  mkdirSync(outDir, { recursive: true });

  const meta = await sharp(source).metadata();
  const sourceWidth = meta.width ?? 0;
  // The real format, not the extension. A WAV renamed to .webp would otherwise
  // pass the filename test and be copied to public/ as a carousel slide.
  const sourceIsWebp = meta.format === 'webp';

  // Which widths this source can actually supply. Anything at or above its own
  // width collapses onto the source size — enlarging would only produce a
  // heavier blur — and duplicates are dropped.
  const targets = [...new Set(widths.map((w) => Math.min(w, sourceWidth) || w))].sort((x, y) => x - y);
  const multi = targets.length > 1;

  const variants = [];
  let bytes = 0;

  for (const width of targets) {
    const file = `${baseName}${multi ? `-${width}` : ''}.webp`;
    const out = join(outDir, file);

    const info = await sharp(source)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality, effort: 5 })
      .toFile(out);

    // At its own full width a WebP source is often its own best variant, and
    // re-encoding it is a second lossy pass for nothing. But only often: a
    // near-lossless export is not, and copying one shipped a 6 MB file as the
    // home page hero. Encode either way and keep whichever is smaller, so the
    // shortcut applies where it earns its place instead of on faith.
    if (sourceIsWebp && width === sourceWidth && statSync(source).size < info.size) {
      copyFileSync(source, out);
      bytes += statSync(source).size;
      variants.push({ url: `${publicPath}/${file}`, width, height: meta.height });
      continue;
    }

    bytes += info.size;
    variants.push({ url: `${publicPath}/${file}`, width: info.width, height: info.height });
  }

  const primary = variants[variants.length - 1];
  return {
    primary,
    srcset: multi ? variants.map((v) => `${v.url} ${v.width}w`).join(', ') : undefined,
    bytes,
  };
}

export const kb = (n) => `${Math.round(n / 1024)} kB`;
