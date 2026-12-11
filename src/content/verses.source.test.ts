/**
 * Every Bible word of the app against the Luther 1912 text (public domain,
 * npm package "xmlbible-lut1912"). Runs only when the source is present:
 *   npm pack xmlbible-lut1912 && tar xzf xmlbible-lut1912-*.tgz
 *   LUT1912_DIR=package/text npx vitest run src/content/verses.source.test.ts
 * On the build server (CI) a missing source fails the build.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { VERSES } from './verses';

const dir = process.env.LUT1912_DIR;
const available = !!dir && existsSync(dir);
if (process.env.CI && !available) throw new Error(`Luther 1912 source not found (LUT1912_DIR=${dir ?? ''})`);

function verseText(path: string, book: string, chapter: string, verse: string): string | undefined {
  for (const f of readdirSync(path)) {
    const s = readFileSync(join(path, f), 'utf8');
    if (/bsname="([^"]+)"/.exec(s)?.[1] !== book) continue;
    const ch = new RegExp(`<CHAPTER cnumber="${chapter}">([\\s\\S]*?)</CHAPTER>`).exec(s)?.[1];
    const v = ch && new RegExp(`<VERS vnumber="${verse}">([\\s\\S]*?)</VERS>`).exec(ch)?.[1];
    return v?.replace(/<[^>]+>/g, '').trim();
  }
  return undefined;
}

describe.skipIf(!available)('Bible words against Luther 1912', () => {
  it.each(Object.entries(VERSES))('%s is verbatim', (_key, v) => {
    const [book, cv] = v.source.split(' ') as [string, string];
    const [chapter, verse] = cv.split(',') as [string, string];
    const source = verseText(dir!, book, chapter, verse);
    if ('part' in v && v.part) {
      for (const piece of v.text.split('…').map((x) => x.trim()).filter(Boolean)) expect(source).toContain(piece);
    } else expect(source).toBe(v.text);
  });
});
