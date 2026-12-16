#!/usr/bin/env node
/**
 * WHICH RECORDS ARE ACTUALLY FOR SALE.
 * -----------------------------------------------------------------------------
 * The shop and the "Buy on Bandcamp" buttons only point at a record's own page
 * when the label has one. Without an entry a buyer lands on the shop front and
 * has to find the record again, so the table has to keep up with what gets
 * published — and 54 of 75 records are not on Bandcamp at all today.
 *
 *   npm run bandcamp          see what changed, write nothing
 *   npm run bandcamp -- --write   update the table in site.ts
 *
 * For every record with no entry it tries the conventional album URL and reads
 * the page title back: a page only counts when it names the same record, so a
 * slug that happens to collide with another release is never adopted.
 *
 * Entries already in the table are never rewritten — some were corrected by
 * hand because the label's slug differs from ours — but one that has stopped
 * resolving is reported, since a dead buy button is worse than none.
 * -----------------------------------------------------------------------------
 */

import { readFile, writeFile } from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = join(root, 'src', 'content', 'site.ts');
const DIST = join(root, 'dist', 'releases');
const WRITE = process.argv.includes('--write');

const log = (m) => console.log(`[bandcamp] ${m}`);
const warn = (m) => console.warn(`[bandcamp] ⚠  ${m}`);

const norm = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const albumUrl = (slug) => `https://kineticdistro.bandcamp.com/album/${slug}`;

/** The record's own title, as the site prints it. */
const siteTitles = () => {
  const out = new Map();
  for (const slug of readdirSync(DIST, { withFileTypes: true })) {
    if (!slug.isDirectory()) continue;
    const page = join(DIST, slug.name, 'index.html');
    if (!existsSync(page)) continue;
    out.set(slug.name, page);
  }
  return out;
};

const titleOf = async (page) => {
  const html = await readFile(page, 'utf8');
  const m = html.match(/<title>([^<]*)<\/title>/);
  return m ? m[1].split('—')[0].trim() : '';
};

/**
 * Asks Bandcamp about one album.
 *
 * Returns `{ gone: true }` only for a real 404. Everything else — a refused
 * connection, a rate-limit after a hundred requests in a row — comes back as
 * `{ unknown: true }`, because the two must not be confused: a run that
 * mistakes throttling for a dead page would have the label delete buy buttons
 * that work. Checked against five entries reported dead that all answered 200
 * on their own.
 */
async function ask(url, { tries = 3 } = {}) {
  for (let attempt = 1; attempt <= tries; attempt++) {
    let res;
    try {
      res = await fetch(url, { redirect: 'follow' });
    } catch {
      await sleep(attempt * 1500);
      continue;
    }

    if (res.status === 404) return { gone: true };

    if (res.ok) {
      const html = await res.text();
      return { title: (html.match(/<title>([^<]*)<\/title>/) || ['', ''])[1].split('|')[0].trim() };
    }

    // 429, 5xx, anything else: back off and ask again.
    await sleep(attempt * 1500);
  }
  return { unknown: true };
}

if (!existsSync(DIST)) {
  warn('dist/releases absent — lancer `npm run build` d’abord');
  process.exit(1);
}

const src = await readFile(SITE, 'utf8');
const start = src.indexOf('export const bandcamp: Record<string, string> = {');
if (start === -1) {
  warn('table bandcamp introuvable dans site.ts');
  process.exit(1);
}
const end = src.indexOf('\n};', start);
const block = src.slice(start, end);
const known = new Set([...block.matchAll(/^  '([a-z0-9-]+)':/gm)].map((m) => m[1]));

const pages = siteTitles();
const missing = [...pages.keys()].filter((s) => !known.has(s));

log(`${pages.size} disques · ${known.size} déjà dans la table · ${missing.length} à tester`);

const found = [];
for (const slug of missing) {
  const res = await ask(albumUrl(slug));
  if (res.title) {
    const mine = await titleOf(pages.get(slug));
    if (norm(res.title) === norm(mine)) found.push(slug);
    else warn(`${slug}: la page existe mais s’intitule « ${res.title} » (ici « ${mine} »)`);
  }
  await sleep(600);
}

// A button that leads nowhere is worse than no button — but only a real 404
// counts, and an entry whose state could not be established is said to be
// unknown rather than quietly dropped.
const dead = [];
const unsure = [];
for (const slug of known) {
  // `[\s\S]` rather than `\n`: the long URLs sit on their own line, and the
  // file's line ending is CRLF.
  const url = (block.match(new RegExp(`'${slug}':[\\s\\S]{0,8}?'([^']+)'`)) || [])[1];
  if (!url) {
    unsure.push(`${slug} (URL illisible dans site.ts)`);
    continue;
  }
  const res = await ask(url);
  if (res.gone) dead.push(slug);
  else if (res.unknown) unsure.push(`${slug} (Bandcamp n’a pas répondu)`);
  await sleep(600);
}

log(`${found.length} nouvelle(s) page(s) confirmée(s)`);
found.forEach((s) => console.log(`   + ${s}`));
if (dead.length) {
  warn(`${dead.length} entrée(s) renvoient 404 :`);
  dead.forEach((s) => console.log(`   ! ${s}`));
}
if (unsure.length) {
  log(`${unsure.length} entrée(s) non vérifiées — à relancer, rien à corriger :`);
  unsure.forEach((s) => console.log(`   ? ${s}`));
}

if (!found.length) {
  log('rien à ajouter');
  process.exit(0);
}

if (!WRITE) {
  log('relancer avec --write pour mettre à jour site.ts');
  process.exit(0);
}

const lines = found
  .sort()
  .map((slug) => {
    const one = `  '${slug}': '${albumUrl(slug)}',\n`;
    return one.trimEnd().length > 100
      ? `  '${slug}':\n    '${albumUrl(slug)}',\n`
      : one;
  })
  .join('');

// site.ts is CRLF on this machine, so the anchor has to match the file's own
// line ending — matching on "\n" silently found nothing and the script then
// reported a write it had not made.
const eol = src.includes('\r\n') ? '\r\n' : '\n';
const anchor = `export const bandcamp: Record<string, string> = {${eol}`;
if (!src.includes(anchor)) {
  warn('ancre de la table introuvable — rien écrit');
  process.exit(1);
}

const next = src.replace(anchor, anchor + lines.split('\n').join(eol));
if (next === src) {
  warn('le remplacement n’a rien changé — rien écrit');
  process.exit(1);
}

await writeFile(SITE, next, 'utf8');

// Read it back rather than trust the write: this is the step that failed
// silently before.
const after = await readFile(SITE, 'utf8');
const landed = found.filter((slug) => after.includes(`'${slug}': '`) || after.includes(`'${slug}':`));
if (landed.length !== found.length) {
  warn(`seules ${landed.length}/${found.length} entrées sont relues dans site.ts`);
  process.exit(1);
}
log(`site.ts mis à jour — ${found.length} entrée(s) ajoutée(s), relues dans le fichier`);
