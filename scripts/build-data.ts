import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { decodeCsvBytes, parseHostCourses, parseHomeModules, parseHostRules, parseLayers, DataError } from './pipeline';

const root = resolve(__dirname, '..');
const out = resolve(root, 'src/data/generated');

try {
  const notices: string[] = [];
  const host = parseHostCourses(decodeCsvBytes(readFileSync(resolve(root, 'data/raw/Maastricht_Modules.csv'))));
  const home = parseHomeModules(
    decodeCsvBytes(readFileSync(resolve(root, 'data/raw/TCD_Modules.csv'))),
    'TCD_Modules.csv',
    notices,
  );
  const rules = parseHostRules(readFileSync(resolve(root, 'data/host_rules.json'), 'utf8'));

  const layers = parseLayers(readFileSync(resolve(root, 'data/layers.json'), 'utf8'));

  // Rules must cover every period the courses run in, or the Check screen cannot date them.
  const known = new Set(rules.periods.map((p) => p.n));
  for (const c of host) {
    for (const p of c.periods) {
      if (!known.has(p)) throw new DataError(`${c.code}: runs in period ${p}, which host_rules.json does not define`);
    }
  }

  mkdirSync(out, { recursive: true });
  writeFileSync(resolve(out, 'host_courses.json'), JSON.stringify(host, null, 1) + '\n');
  writeFileSync(resolve(out, 'tcd_modules.json'), JSON.stringify(home, null, 1) + '\n');
  writeFileSync(resolve(out, 'host_rules.json'), JSON.stringify(rules, null, 1) + '\n');
  writeFileSync(resolve(out, 'layers.json'), JSON.stringify(layers, null, 1) + '\n');
  console.log(`data: ${host.length} host courses, ${home.length} TCD modules, ${rules.periods.length} periods`);
  for (const n of notices) console.warn(`data notice: ${n}`);
} catch (e) {
  console.error(`\nData build failed. ${e instanceof Error ? e.message : String(e)}\n`);
  process.exit(1);
}
