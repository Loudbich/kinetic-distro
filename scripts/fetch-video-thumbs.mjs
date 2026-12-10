#!/usr/bin/env node
/**
 * VIDEO THUMBNAILS — fetched once, then ours.
 * -----------------------------------------------------------------------------
 * Every clip of a record used the record's sleeve as its still, so five videos
 * from one album looked identical. YouTube already has a frame for each.
 *
 * Pointing at i.ytimg.com would have been one line, and would have put eleven
 * requests to Google on a page that currently makes none — the whole reason the
 * players are click-to-load. So the frames are pulled down once, committed, and
 * served from this site like every other image.
 *
 *   npm run thumbs
 *
 * Only missing ones are fetched, so this is cheap to re-run and the build never
 * depends on YouTube being reachable. Drop your own file in assets/video-thumbs
 * named <videoId>.jpg to override one.
 * -----------------------------------------------------------------------------
 */

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'assets', 'video-thumbs');

const log = (m) => console.log(`[thumbs] ${m}`);
const warn = (m) => console.warn(`[thumbs] ⚠  ${m}`);

/** Biggest first: maxres is the 1280x720 frame, the others are padded 4:3. */
const CANDIDATES = ['maxresdefault', 'sddefault', 'hqdefault'];

const idsFromSite = async () => {
  const src = await readFile(join(root, 'src', 'content', 'site.ts'), 'utf8');
  const start = src.indexOf('export const video:');
  if (start === -1) return [];
  const end = src.indexOf('\n};', start);
  const block = src.slice(start, end);
  return [...new Set([...block.matchAll(/watch\?v=([A-Za-z0-9_-]{11})/g)].map((m) => m[1]))];
};

async function fetchThumb(id) {
  for (const name of CANDIDATES) {
    const url = `https://i.ytimg.com/vi/${id}/${name}.jpg`;
    let res;
    try {
      res = await fetch(url);
    } catch (err) {
      warn(`${id}: ${err.message}`);
      return undefined;
    }
    if (!res.ok) continue;

    const buf = Buffer.from(await res.arrayBuffer());
    // YouTube answers 200 with a 1x1 placeholder for sizes a video lacks.
    if (buf.length < 2000) continue;
    return { buf, name };
  }
  return undefined;
}

const ids = await idsFromSite();
if (!ids.length) {
  log('aucune vidéo déclarée dans site.ts');
  process.exit(0);
}

mkdirSync(OUT, { recursive: true });

let fetched = 0;
let held = 0;

for (const id of ids) {
  const dest = join(OUT, `${id}.jpg`);
  if (existsSync(dest)) {
    held++;
    continue;
  }

  const got = await fetchThumb(id);
  if (!got) {
    warn(`${id}: aucune vignette récupérable`);
    continue;
  }

  writeFileSync(dest, got.buf);
  log(`${id} — ${got.name} (${Math.round(got.buf.length / 1024)} kB)`);
  fetched++;
}

log(`${fetched} vignette(s) récupérée(s), ${held} déjà présente(s), sur ${ids.length} clip(s)`);
