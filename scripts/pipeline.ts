import { parse } from 'csv-parse/sync';
import { z } from 'zod';
import {
  NOT_PUBLISHED,
  hostCourseSchema,
  homeModuleSchema,
  hostRulesSchema,
  layersSchema,
  type HostCourse,
  type HomeModule,
  type HostRules,
  type Layers,
} from '../src/lib/schemas';

const CP1252: Record<number, string> = {
  0x80: '€', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…', 0x86: '†', 0x87: '‡', 0x88: 'ˆ',
  0x89: '‰', 0x8a: 'Š', 0x8b: '‹', 0x8c: 'Œ', 0x8e: 'Ž', 0x91: '‘', 0x92: '’', 0x93: '“',
  0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—', 0x98: '˜', 0x99: '™', 0x9a: 'š', 0x9b: '›',
  0x9c: 'œ', 0x9e: 'ž', 0x9f: 'Ÿ',
};

/**
 * Decode CSV bytes that may mix UTF-8 with stray Windows-1252 bytes
 * (the TCD file does). Valid UTF-8 sequences are kept; lone bytes are read as cp1252.
 */
export function decodeCsvBytes(buf: Uint8Array): string {
  const latin = Buffer.from(buf).toString('latin1');
  const text = latin.replace(/[\xc2-\xf4][\x80-\xbf]+/g, (seq) => {
    const bytes = Buffer.from(seq, 'latin1');
    const dec = new TextDecoder('utf-8', { fatal: true });
    try {
      return dec.decode(bytes);
    } catch {
      return seq;
    }
  });
  return text
    .replace(/[\x80-\x9f]/g, (c) => CP1252[c.charCodeAt(0)] ?? c)
    .replace(/^\uFEFF/, '');
}

export class DataError extends Error {}

type Raw = Record<string, string>;

function readRows(text: string, file: string): Raw[] {
  const rows = parse(text, {
    columns: (h: string[]) => h.map((c, i) => c.trim() || `_col${i}`),
    skip_empty_lines: true,
    relax_column_count: true,
    bom: true,
  }) as Raw[];
  const kept = rows.filter((r) => (r.code ?? '').trim() !== '' || (r.name ?? '').trim() !== '');
  if (kept.length === 0) throw new DataError(`${file}: no data rows`);
  return kept;
}

function fail(file: string, row: Raw, field: string, msg: string): never {
  throw new DataError(`${file}: row "${row.code || row.name || '?'}" field "${field}": ${msg}`);
}

function jsonField<T>(file: string, row: Raw, field: string, schema: z.ZodType<T>, empty: T): T {
  const v = (row[field] ?? '').trim();
  if (v === '') return empty;
  let parsed: unknown;
  try {
    parsed = JSON.parse(v);
  } catch {
    return fail(file, row, field, `not valid JSON: ${v.slice(0, 60)}`);
  }
  const res = schema.safeParse(parsed);
  if (!res.success) return fail(file, row, field, res.error.issues[0]?.message ?? 'invalid');
  return res.data;
}

function num(file: string, row: Raw, field: string): number {
  const n = Number((row[field] ?? '').trim());
  if (!Number.isFinite(n) || (row[field] ?? '').trim() === '') fail(file, row, field, `not a number: "${row[field] ?? ''}"`);
  return n;
}

function isoDate(file: string, row: Raw): string {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec((row.updatedAt ?? '').trim());
  if (!m?.[1]) return fail(file, row, 'updatedAt', `no date: "${row.updatedAt ?? ''}"`);
  return m[1];
}

/** "1. text" numbering is kept; entries containing line breaks become separate items. */
function outcomes(list: string[]): string[] {
  return list.flatMap((s) => s.split(/\r?\n+/)).map((s) => s.trim()).filter(Boolean);
}

export function parsePeriods(file: string, row: Raw): number[] {
  const nums = [...(row.academicTerm ?? '').matchAll(/\d+/g)].map((m) => Number(m[0]));
  if (nums.length === 0) return fail(file, row, 'academicTerm', `cannot read a period from "${row.academicTerm ?? ''}"`);
  return [...new Set(nums)].sort((a, b) => a - b);
}

export function parseHostCourses(text: string, file = 'Maastricht_Modules.csv'): HostCourse[] {
  const seen = new Set<string>();
  return readRows(text, file).map((row) => {
    const code = (row.code ?? '').trim();
    if (!code) fail(file, row, 'code', 'missing');
    if (seen.has(code)) fail(file, row, 'code', 'duplicate code');
    seen.add(code);
    const course = {
      code,
      name: (row.name ?? '').trim(),
      ects: num(file, row, 'ects'),
      eqfLevel: num(file, row, 'eqfLevel'),
      description: (row.description ?? '').trim(),
      learningOutcomes: outcomes(jsonField(file, row, 'learningOutcomes', z.array(z.string()), [])),
      language: jsonField(file, row, 'language', z.array(z.string()), []),
      periods: parsePeriods(file, row),
      exchangeEligible: (row.isAvailable ?? '').trim().toUpperCase() === 'TRUE',
      assessment: jsonField(
        file,
        row,
        'assessment',
        z.array(z.object({ label: z.string(), weight: z.number().nullable() })),
        [],
      ).map((a) => ({ label: a.label, weight: a.weight ?? NOT_PUBLISHED })),
      workload: NOT_PUBLISHED,
      url: (row.url ?? '').trim(),
      capturedAt: isoDate(file, row),
    };
    const res = hostCourseSchema.safeParse(course);
    if (!res.success) return fail(file, row, res.error.issues[0]?.path.join('.') ?? '?', res.error.issues[0]?.message ?? 'invalid');
    return res.data;
  });
}

const YEAR_BY_SEGMENT: Record<string, 1 | 2 | 3> = { jf: 1, sf: 2, js: 3 };

export function parseHomeModules(text: string, file = 'TCD_Modules.csv', notices: string[] = []): HomeModule[] {
  const seen = new Set<string>();
  return readRows(text, file).map((row) => {
    const code = (row.code ?? '').trim();
    if (!code) fail(file, row, 'code', 'missing');
    if (seen.has(code)) fail(file, row, 'code', 'duplicate code');
    seen.add(code);
    const url = (row.url ?? '').trim();
    const seg = /\/module-outlines\/([a-z]{2})\//.exec(url)?.[1] ?? '';
    const year = YEAR_BY_SEGMENT[seg];
    if (!year) fail(file, row, 'url', `cannot read year of study from path segment "${seg}"`);
    const assessment = jsonField(
      file,
      row,
      'assessment',
      z.array(z.object({ label: z.string(), weight: z.number() })),
      [],
    );
    const total = assessment.reduce((s, a) => s + a.weight, 0);
    if (assessment.length > 0 && total !== 100) {
      notices.push(`${code} ${row.name}: assessment weights add up to ${total}%, shown as published`);
    }
    const hours = jsonField(
      file,
      row,
      'workload',
      z.array(z.object({ hours: z.number(), category: z.string() })),
      [],
    );
    const mod = {
      code,
      name: (row.name ?? '').trim(),
      ects: num(file, row, 'ects'),
      eqfLevel: num(file, row, 'eqfLevel'),
      description: (row.description ?? '').trim(),
      learningOutcomes: outcomes(jsonField(file, row, 'learningOutcomes', z.array(z.string()), [])),
      term: (row.academicTerm ?? '').trim().toLowerCase(),
      assessment,
      workload: hours.length === 0 ? NOT_PUBLISHED : hours,
      url,
      capturedAt: isoDate(file, row),
      yearOfStudy: year,
    };
    const res = homeModuleSchema.safeParse(mod);
    if (!res.success) return fail(file, row, res.error.issues[0]?.path.join('.') ?? '?', res.error.issues[0]?.message ?? 'invalid');
    return res.data;
  });
}

export function parseHostRules(json: string): HostRules {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new DataError('host_rules.json: not valid JSON');
  }
  const res = hostRulesSchema.safeParse(data);
  if (!res.success) {
    const i = res.error.issues[0];
    throw new DataError(`host_rules.json: ${i?.path.join('.')}: ${i?.message}`);
  }
  return res.data;
}

export function parseLayers(json: string): Layers {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new DataError('layers.json: not valid JSON');
  }
  const res = layersSchema.safeParse(data);
  if (!res.success) {
    const i = res.error.issues[0];
    throw new DataError(`layers.json: ${i?.path.join('.')}: ${i?.message}`);
  }
  return res.data;
}
