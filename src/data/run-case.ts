import { checkDocument } from '../engine/extract.ts';
import { reviewDocument } from '../engine/document.ts';
import { auditTable } from '../engine/data.ts';
import { parseCsv } from '../engine/table.ts';
import { splitOverlap } from '../engine/ml.ts';
import { reviewPackage } from '../engine/repro.ts';
import { citeFindings, compareRef, parseText } from '../engine/citations.ts';
import type { Finding } from '../engine/types.ts';
import { DEMO_RECORD } from './cases.ts';
import type { Case } from './cases.ts';
/** Runs one case through the same engine that checks uploaded files. */
export function runCase(c: Case, v: 'before' | 'after'): Finding[] {
  const s = c[v]; switch (c.kind) {
    case 'text': { const d = { name: 'example', pages: [s], method: 'Typed text', reliability: '' }; return [...checkDocument(d).findings, ...reviewDocument(d).findings]; }
    case 'data': return auditTable(parseCsv(s, 'example.csv')).findings;
    case 'split': { const [a, b] = s.split('\n---\n').map((x, i) => parseCsv(x, i ? 'test.csv' : 'train.csv')); return splitOverlap(a, b, 'patient'); }
    case 'package': { const files = s.split(/^# (?=\S+\.\w+$)/m).filter(Boolean).map(x => { const i = x.indexOf('\n'); return { name: x.slice(0, i).trim(), text: x.slice(i + 1) }; }), code = files.filter(f => /\.R$/.test(f.name)), docs = files.filter(f => /readme|lock/i.test(f.name)); return reviewPackage(code, files.filter(f => !code.includes(f) && !docs.includes(f)).map(f => f.name), docs).findings; }
    case 'citation': { const ref = parseText(s), r = compareRef(ref, DEMO_RECORD); return r.status === 'verified' ? [] : citeFindings([{ ref, status: r.status, record: DEMO_RECORD, diffs: r.diffs, candidates: [], note: 'The identifier exists, but some details differ.' }]); }
  }
}
