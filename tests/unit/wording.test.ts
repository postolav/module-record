import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const BANNED = /\b(match\w*|approv\w*|equivalen\w*)\b/i;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return f === 'generated' ? [] : walk(p);
    return /\.(tsx?|json)$/.test(f) ? [p] : [];
  });
}

describe('interface wording', () => {
  // src/lib/copy.ts holds the disclaimers, the only allowed place for these words.
  const files = [...walk('src'), 'data/layers.json'].filter((f) => !f.replace(/\\/g, '/').endsWith('src/lib/copy.ts'));
  it.each(files)('%s avoids "match", "approved" and "equivalent"', (f) => {
    const hit = readFileSync(f, 'utf8').split('\n').map((l, i) => [i + 1, l] as const).filter(([, l]) => BANNED.test(l) && !/^\s*(\/\/|\*|\/\*)/.test(l));
    expect(hit).toEqual([]);
  });
  it('the disclaimers themselves exist', () => {
    const copy = readFileSync('src/lib/copy.ts', 'utf8');
    expect(copy).toContain('This is an independent student project illustrating module selection that is informed by archive data. Not academic advice. Not affiliated with TCD or Maastricht University.');
    expect(copy).toContain('This is a draft. No course on this list has been approved by TCD.');
  });
});
