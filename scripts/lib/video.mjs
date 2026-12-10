/**
 * CAROUSEL MOTION — the label's own clips, re-encoded for the web.
 * -----------------------------------------------------------------------------
 * A slide can move. Drop a clip in `assets/Caroussel/video/` named after the
 * artist, exactly like the stills, and the home carousel plays it behind that
 * artist's name instead of the still.
 *
 * What comes out is deliberately not a music video:
 *
 *   - no audio track at all. The hero plays on its own, and a page that makes
 *     noise unasked is a page people close. Stripping the track also removes
 *     most of the weight.
 *   - a few seconds, looped. A slide is on screen for 6.5s.
 *   - 1920 wide, which is what the slide draws at on a large screen.
 *   - two formats: VP9 in WebM for browsers that take it, H.264 in MP4 for the
 *     rest, so no visitor is left with a still because of their browser.
 *
 * Re-encoding is slow, so a clip whose output is newer than its source is left
 * alone: adding one artist does not re-encode the others.
 *
 * These are the label's own masters. Nothing here downloads from YouTube.
 * -----------------------------------------------------------------------------
 */

import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

/** Everything ffmpeg will be asked to read. */
export const VIDEO_EXT = new Set(['.mp4', '.mov', '.webm', '.m4v', '.mkv', '.avi']);

const WIDTH = 1920;

/** `-2` keeps the aspect ratio and lands on an even height, which both codecs need. */
const SCALE = `scale=${WIDTH}:-2:flags=lanczos`;

export const hasFfmpeg = async () => {
  try {
    await run('ffmpeg', ['-version']);
    return true;
  } catch {
    return false;
  }
};

/** Intrinsic size, so the markup can declare a box and not shift the page. */
async function probe(path) {
  const { stdout } = await run('ffprobe', [
    '-v', 'error',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height,duration',
    '-of', 'json',
    path,
  ]);
  const s = JSON.parse(stdout).streams?.[0] ?? {};
  return {
    width: Number(s.width) || undefined,
    height: Number(s.height) || undefined,
    seconds: Number(s.duration) || undefined,
  };
}

const fresh = (src, out) =>
  existsSync(out) && statSync(out).mtimeMs >= statSync(src).mtimeMs;

/**
 * Encode one clip to both formats. Returns the manifest entry, or undefined
 * when ffmpeg fails — a slide without motion still has its still.
 */
export async function encodeClip(src, outDir, baseName, { log = () => {} } = {}) {
  mkdirSync(outDir, { recursive: true });

  const mp4 = join(outDir, `${baseName}.mp4`);
  const webm = join(outDir, `${baseName}.webm`);

  const common = ['-y', '-i', src, '-an', '-vf', SCALE, '-pix_fmt', 'yuv420p'];

  try {
    if (!fresh(src, mp4)) {
      log(`encodage ${baseName}.mp4`);
      await run('ffmpeg', [
        ...common,
        '-c:v', 'libx264',
        '-profile:v', 'high',
        '-crf', '26',
        '-preset', 'slow',
        // Lets the browser start playing before the whole file has arrived.
        '-movflags', '+faststart',
        mp4,
      ], { maxBuffer: 1 << 26 });
    }

    if (!fresh(src, webm)) {
      log(`encodage ${baseName}.webm`);
      await run('ffmpeg', [
        ...common,
        '-c:v', 'libvpx-vp9',
        '-crf', '34',
        '-b:v', '0',
        '-row-mt', '1',
        webm,
      ], { maxBuffer: 1 << 26 });
    }
  } catch (err) {
    log(`⚠  ${baseName}: ffmpeg a échoué — ${String(err.message).split('\n')[0]}`);
    return undefined;
  }

  const meta = await probe(mp4).catch(() => ({}));
  return {
    mp4: `/carousel-video/${baseName}.mp4`,
    webm: `/carousel-video/${baseName}.webm`,
    width: meta.width,
    height: meta.height,
    seconds: meta.seconds,
    bytes: statSync(mp4).size + statSync(webm).size,
  };
}
