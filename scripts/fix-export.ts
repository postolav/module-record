/**
 * Next 16.5 writes client-navigation payloads as  <route>/__next.<route>/__PAGE__.txt  but the
 * browser asks for  <route>/__next.<route>.__PAGE__.txt . Without the second name every in-app
 * navigation 404s and falls back to a full page load. This adds the flat-named copies.
 */
import { copyFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const out = resolve(__dirname, '..', 'out');

function walk(dir: string): number {
  let n = 0;
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (!statSync(p).isDirectory()) continue;
    if (f.startsWith('__next.')) {
      const walkFiles = (d: string, rel: string[] = []): string[][] =>
        readdirSync(d).flatMap((x) => (statSync(join(d, x)).isDirectory() ? walkFiles(join(d, x), [...rel, x]) : [[...rel, x]]));
      for (const rel of walkFiles(p)) {
        const dest = join(dir, `${f}.${rel.join('.')}`);
        if (!existsSync(dest)) {
          copyFileSync(join(p, ...rel), dest);
          n++;
        }
      }
    } else {
      n += walk(p);
    }
  }
  return n;
}

if (!existsSync(out)) throw new Error('out/ not found: run next build first');
console.log(`export fix: added ${walk(out)} flat payload file(s)`);
