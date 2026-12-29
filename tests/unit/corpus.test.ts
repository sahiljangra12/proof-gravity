import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { checkDocument } from '../../src/engine/extract';
const C: { text: string; kind: string; error: boolean }[] = JSON.parse(readFileSync('validation/fixtures/corpus.json', 'utf8'));
it('measures detection on labelled synthetic sentences', () => {
  let tp = 0, fp = 0, fn = 0, tn = 0, missed = 0; const bad: string[] = [];
  for (const c of C) { const f = checkDocument({ name: 's', pages: [c.text], method: 'text', reliability: '' }).findings.filter(x => /test:|test /.test(x.title)); if (!f.length || f.every(x => x.status === 'insufficient')) { missed++; bad.push('MISS ' + c.text); continue; } const hit = f.some(x => x.status === 'discrepancy' || x.status === 'potential'); if (c.error) hit ? tp++ : fn++; else hit ? fp++ : tn++; if (hit !== c.error) bad.push(`${c.error ? 'FN' : 'FP'} ${c.text} → ${f[0].recalculated} ${f[0].range}`); }
  const r = { date: new Date().toISOString().slice(0, 10), sentences: C.length, withError: C.filter(c => c.error).length, notExtracted: missed, truePositive: tp, falseNegative: fn, falsePositive: fp, trueNegative: tn };
  if (bad.length) console.log(bad.slice(0, 12).join('\n')); console.log(r);
  if (process.env.WRITE_RESULTS) { mkdirSync('src/data', { recursive: true }); writeFileSync('src/data/detection.json', JSON.stringify(r, null, 1) + '\n'); }
  expect(missed / C.length).toBeLessThan(0.01); expect(fp / (fp + tn)).toBeLessThan(0.01); expect(fn / (tp + fn)).toBeLessThan(0.02);
});
