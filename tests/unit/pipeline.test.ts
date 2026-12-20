import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DataError, decodeCsvBytes, parseHomeModules, parseHostCourses, parseHostRules } from '../../scripts/pipeline';

const HEAD = 'code,name,ects,eqfLevel,description,learningOutcomes,language,academicTerm,year,isAvailable,updatedAt,assessment,workload,url,\n';
const row = (o: Record<string, string> = {}) => {
  const r = {
    code: 'EBC2001', name: 'Macro', ects: '6.5', eqfLevel: '6', description: '', learningOutcomes: '["A\\nB"]',
    language: '["en"]', academicTerm: 'period 1, 4', year: '', isAvailable: 'TRUE', updatedAt: '2026-09-11 00:00:00+00',
    assessment: '[{"label":"Exam","weight":null}]', workload: '', url: 'https://x.org/a', ...o,
  };
  const q = (v: string) => `"${v.replace(/"/g, '""')}"`;
  return Object.values(r).map(q).join(',') + ',\n';
};
const host = (o?: Record<string, string>) => parseHostCourses(HEAD + row(o));

describe('host course parsing', () => {
  it('normalises periods, outcomes, weights and dates', () => {
    const [c] = host();
    expect(c).toMatchObject({
      periods: [1, 4],
      learningOutcomes: ['A', 'B'],
      workload: 'notPublished',
      capturedAt: '2026-09-11',
      assessment: [{ label: 'Exam', weight: 'notPublished' }],
      exchangeEligible: true,
    });
  });
  it('keeps the description, trimmed, with its paragraph breaks', () => {
    const [c] = host({ description: '  First para.\nSecond para.  ' });
    expect(c?.description).toBe('First para.\nSecond para.');
  });
  it('keeps real numeric weights and treats empty JSON columns as empty', () => {
    const [c] = host({ assessment: '[{"label":"Exam","weight":40}]', language: '', learningOutcomes: '' });
    expect(c?.assessment[0]?.weight).toBe(40);
    expect(c?.language).toEqual([]);
    expect(c?.learningOutcomes).toEqual([]);
  });
  it('ignores empty trailing rows', () => {
    expect(parseHostCourses(HEAD + row() + ',,,,,,,,,,,,,,\n\n')).toHaveLength(1);
  });
  it('fails with a clear message on a missing code', () => {
    expect(() => parseHostCourses(HEAD + row({ code: '' }))).toThrow(/field "code": missing/);
  });
  it('fails on non-numeric or empty ECTS', () => {
    expect(() => host({ ects: 'six' })).toThrow(/field "ects": not a number/);
    expect(() => host({ ects: '' })).toThrow(/field "ects"/);
  });
  it('fails on an unreadable period', () => {
    expect(() => host({ academicTerm: 'autumn' })).toThrow(/academicTerm.*cannot read a period/);
  });
  it('fails on bad JSON, wrong JSON shape, missing date, bad URL and duplicates', () => {
    expect(() => host({ language: '[en' })).toThrow(/not valid JSON/);
    expect(() => host({ language: '{"a":1}' })).toThrow(/field "language"/);
    expect(() => host({ updatedAt: '' })).toThrow(/field "updatedAt"/);
    expect(() => host({ url: 'nope' })).toThrow(DataError);
    expect(() => parseHostCourses(HEAD + row() + row())).toThrow(/duplicate code/);
  });
  it('fails on a file with no data', () => {
    expect(() => parseHostCourses(HEAD)).toThrow(/no data rows/);
  });
});

describe('TCD module parsing', () => {
  const T = (o: Record<string, string> = {}, notices: string[] = []) =>
    parseHomeModules(HEAD + row({
      code: 'BUU22580', name: 'Ethics', academicTerm: 'semester 1',
      assessment: '[{"label":"Test","weight":20},{"label":"Exam","weight":80}]',
      workload: '[{"hours":22,"category":"Lectures"}]',
      url: 'https://www.tcd.ie/media/tcd/business/pdfs/module-outlines/sf/BUU22580.docx', ...o,
    }), 'T.csv', notices);
  it('derives year of study from the URL and keeps workload hours', () => {
    expect(T()[0]).toMatchObject({ yearOfStudy: 2, term: 'semester 1', workload: [{ hours: 22, category: 'Lectures' }] });
    expect(T({ url: 'https://t.ie/module-outlines/jf/x.docx' })[0]?.yearOfStudy).toBe(1);
    expect(T({ url: 'https://t.ie/module-outlines/js/x.docx' })[0]?.yearOfStudy).toBe(3);
  });
  it('marks an empty workload as notPublished', () => {
    expect(T({ workload: '[]' })[0]?.workload).toBe('notPublished');
    expect(T({ workload: '' })[0]?.workload).toBe('notPublished');
  });
  it('reports weights that do not add up to 100 without failing', () => {
    const notices: string[] = [];
    T({ assessment: '[{"label":"A","weight":60},{"label":"B","weight":50}]' }, notices);
    expect(notices[0]).toContain('110%');
    const none: string[] = [];
    T({ assessment: '' }, none);
    expect(none).toEqual([]);
  });
  it('fails on an unknown year segment or term', () => {
    expect(() => T({ url: 'https://t.ie/module-outlines/xx/x.docx' })).toThrow(/year of study/);
    expect(() => T({ academicTerm: 'summer' })).toThrow(DataError);
    expect(() => T({ code: '' })).toThrow(/missing/);
    const a = row({ code: 'A', academicTerm: 'full year', assessment: '[]', url: 'https://t.ie/module-outlines/sf/a' });
    expect(() => parseHomeModules(HEAD + a + a)).toThrow(/duplicate/);
  });
});

describe('encoding', () => {
  it('keeps UTF-8 and reads stray cp1252 bytes', () => {
    const buf = Buffer.concat([Buffer.from('a – b '), Buffer.from([0x97]), Buffer.from(' c é')]);
    expect(decodeCsvBytes(buf)).toBe('a – b — c é');
  });
  it('reads a truncated UTF-8 sequence byte by byte instead of throwing', () => {
    expect(decodeCsvBytes(Buffer.from([0xc3, 0x97]))).toBe('×');
    expect(decodeCsvBytes(Buffer.from([0xe2, 0x80, 0x20]))).toBe('â€ ');
  });
  it('strips a byte order mark', () => {
    expect(decodeCsvBytes(Buffer.from([0xef, 0xbb, 0xbf, 0x61]))).toBe('a');
  });
});

describe('host rules', () => {
  const good = readFileSync('data/host_rules.json', 'utf8');
  it('accepts the shipped file', () => {
    expect(parseHostRules(good).periods).toHaveLength(4);
  });
  it('rejects bad JSON and a missing field', () => {
    expect(() => parseHostRules('{')).toThrow(/not valid JSON/);
    const bad = JSON.parse(good);
    delete bad.source;
    expect(() => parseHostRules(JSON.stringify(bad))).toThrow(/host_rules.json: source/);
  });
});

describe('the real data files', () => {
  const dec = (p: string) => decodeCsvBytes(readFileSync(p));
  it('host: 117 courses, 2 without outcomes, 8 first-year, 15 BENC', () => {
    const h = parseHostCourses(dec('data/raw/Maastricht_Modules.csv'));
    expect(h).toHaveLength(117);
    expect(h.filter((c) => c.learningOutcomes.length === 0).map((c) => c.code).sort()).toEqual(['BENC2024', 'EBC2030']);
    expect(h.filter((c) => c.code.startsWith('EBC1'))).toHaveLength(8);
    expect(h.filter((c) => c.code.startsWith('BENC'))).toHaveLength(15);
    expect(h.every((c) => c.capturedAt === '2026-09-11')).toBe(true);
  });
  it('TCD: 31 modules (11 + 20), no replacement characters', () => {
    const t = parseHomeModules(dec('data/raw/TCD_Modules.csv'));
    expect(t).toHaveLength(31);
    expect(t.filter((m) => m.yearOfStudy < 3)).toHaveLength(11);
    expect(JSON.stringify(t)).not.toContain('\ufffd');
  });
});
