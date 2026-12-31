#!/usr/bin/env node
// ProofGravity command line. Needs Node 22.18 or newer. Runs offline, except check-references --online.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { checkDocument } from '../src/engine/extract.ts';
import { COVERAGE } from '../src/engine/papertable.ts';
import { reviewDocument } from '../src/engine/document.ts';
import { auditTable } from '../src/engine/data.ts';
import { stripTex } from '../src/engine/tex.ts';
import { parseCsv } from '../src/engine/table.ts';
import { compareResults, reviewPackage, notebookCode } from '../src/engine/repro.ts';
import { CITE_STATUS, citeFindings, duplicates, lookup, parseRefs } from '../src/engine/citations.ts';
import { emptyReport, findingsCsv, toHtml, toMarkdown, validateReport } from '../src/engine/report.ts';
import { validateRecord } from '../src/engine/record.ts';
import { ENGINE_VERSION, STATUS } from '../src/engine/types.ts';
const [cmd, ...rest] = process.argv.slice(2), opt = {}, args = [];
for (let i = 0; i < rest.length; i++) { const a = rest[i]; if (a.startsWith('--')) { const [k, v] = a.slice(2).split('='); opt[k] = v ?? (['tolerance', 'out', 'format', 'title'].includes(k) ? rest[++i] : true); } else args.push(a); }
const HELP = `ProofGravity ${ENGINE_VERSION}

proofgravity validate <record.json>                     check a verification record or report against its schema
proofgravity check-statistics <paper.txt|.md|.tex>      recompute printed statistics
proofgravity check-data <table.csv|.tsv>                audit a dataset
proofgravity compare-results <expected.csv> <observed.csv> [--tolerance 0.01]
proofgravity check-references <refs.bib|.ris|.txt> [--online]
proofgravity generate-report <file or folder>... [--format html|md|json|csv] [--out file] [--title text]

Options: --json prints machine-readable output, --strict also fails on potential inconsistencies.
Exit codes: 0 nothing found, 1 discrepancy found, 2 wrong use or unreadable file.`;
const die = m => { console.error(m); process.exit(2); }, read = f => { try { return readFileSync(f, 'utf8'); } catch { return die(`Cannot read ${f}`); } };
const isTex = f => extname(f).toLowerCase() === '.tex', doc = f => isTex(f) ? { name: basename(f), pages: [stripTex(read(f))], method: 'LaTeX source', reliability: 'Commands were removed with simple rules.' } : { name: basename(f), pages: [read(f)], method: 'Plain text', reliability: 'Read as is.' };
// line numbers of LaTeX files would refer to the text without commands, so they are left out
const check = f => { const r = checkDocument(doc(f)); if (isTex(f)) for (const x of r.findings) if (x.location) delete x.location.line; return r; };
const finish = (fs, extra = {}) => { if (opt.json) console.log(JSON.stringify({ engine: ENGINE_VERSION, ...extra, findings: fs }, null, 2)); else { for (const f of fs.filter(f => f.severity !== 'info')) console.log(`${STATUS[f.status].label}: ${f.title}\n  ${[f.location?.file, f.location?.line && `line ${f.location.line}`, f.location?.section, f.location?.cell].filter(Boolean).join(', ')}${f.reported ? `\n  reported: ${f.reported}${f.inputs ? ` from ${f.inputs}` : ''}` : ''}${f.recalculated ? `\n  recalculated: ${f.recalculated}${f.range ? ` (range ${f.range})` : ''}` : ''}\n  ${f.explanation}\n`); console.log(`${fs.length} checks, ${fs.filter(f => f.status === 'consistent' || f.status === 'consistent-rounding').length} agree, ${fs.filter(f => f.status === 'discrepancy').length} confirmed discrepancies, ${fs.filter(f => f.status === 'potential').length} potential inconsistencies.`); } process.exitCode = fs.some(f => f.status === 'discrepancy' || (opt.strict && f.status === 'potential')) ? 1 : 0; };
const need = n => { if (args.length < n) die(HELP); };
const pairs = f => parseCsv('k,v\n' + read(f).trim(), basename(f)).rows.map(r => [String(r[0] ?? ''), String(r[1] ?? '')]).filter((r, i) => r[0] && !(i === 0 && r[1] && Number.isNaN(Number(r[1].replace(/[%,]/g, '')))));
const walk = p => statSync(p).isDirectory() ? readdirSync(p).filter(x => !x.startsWith('.') && x !== 'node_modules').flatMap(x => walk(join(p, x))) : [p];
switch (cmd) {
  case 'validate': { need(1); let j; try { j = JSON.parse(read(args[0])); } catch { die('The file is not valid JSON.'); } const e = String(j?.schema).startsWith('proofgravity-report') ? validateReport(j) : validateRecord(j); console.log(e.length ? e.join('\n') : 'Valid.'); process.exitCode = e.length ? 1 : 0; break; }
  case 'check-statistics': { need(1); const r = args.map(check); finish(r.flatMap(x => x.findings), { extracted: r.reduce((a, x) => a + x.extracted.length, 0), coverage: r.map((x, i) => ({ file: basename(args[i]), ...x.coverage })) }); if (!opt.json) for (const [i, x] of r.entries()) console.log(`${basename(args[i])}: ${COVERAGE[x.coverage.status]}. ${x.coverage.prose} read in running text, ${x.coverage.inTables} in tables, ${x.coverage.notChecked} not checked.`); break; }
  case 'check-data': { need(1); const a = args.map(f => auditTable(parseCsv(read(f), basename(f)))); finish(a.flatMap(x => x.findings), { tables: a.map(x => ({ name: x.name, rows: x.rows, columns: x.columns.map(c => ({ name: c.name, type: c.type, missing: c.missing, unique: c.unique })) })) }); break; }
  case 'compare-results': { need(2); const tol = Number(opt.tolerance ?? 0); if (!(tol >= 0)) die('The tolerance must be zero or more.'); const r = compareResults(pairs(args[0]), pairs(args[1]), tol); if (opt.json) console.log(JSON.stringify({ engine: ENGINE_VERSION, tolerance: tol, ...r }, null, 2)); else { for (const x of r.rows) console.log(`${x.status.padEnd(17)} ${x.id}: ${x.expected} / ${x.observed || 'missing'}`); console.log(`\n${r.status}: ${r.matched} of ${r.rows.length} agree.`); } process.exitCode = r.matched === r.rows.length && r.rows.length ? 0 : 1; break; }
  case 'check-references': { need(1); const refs = args.flatMap(f => parseRefs(read(f), f)), dup = duplicates(refs); let out = refs.map(ref => ({ ref, status: 'unchecked', diffs: [], candidates: [], note: 'Not looked up. Add --online to compare with public records.' })); if (opt.online) { out = []; for (const r of refs) { out.push(await lookup(r, u => fetch(u, { signal: AbortSignal.timeout(20000) }))); await new Promise(x => setTimeout(x, 450)); } } if (opt.json) console.log(JSON.stringify({ engine: ENGINE_VERSION, duplicates: dup, results: out }, null, 2)); else { for (const x of out) console.log(`${CITE_STATUS[x.status]}: ${x.ref.title ?? x.ref.raw.slice(0, 80)}${opt.online ? `\n  ${x.note}` : ''}`); for (const [a, b, w] of dup) console.log(`Possible duplicate: references ${a + 1} and ${b + 1} (${w})`); console.log(`${refs.length} references read.`); } process.exitCode = citeFindings(out).some(f => f.status === 'potential') ? 1 : 0; break; }
  case 'generate-report': { need(1); const files = args.flatMap(a => { try { return walk(a); } catch { return die(`Cannot read ${a}`); } }), ex = f => extname(f).toLowerCase(), papers = files.filter(f => ['.txt', '.md', '.tex'].includes(ex(f)) && !/readme|requirements/i.test(basename(f))), tables = files.filter(f => ['.csv', '.tsv'].includes(ex(f))), code = files.filter(f => ['.r', '.py', '.do', '.ipynb', '.rmd', '.qmd'].includes(ex(f))), docs = files.filter(f => /^(readme|requirements.*\.txt|renv\.lock|environment\.ya?ml|pyproject\.toml|dockerfile)/i.test(basename(f))), used = new Set([...papers, ...tables, ...code, ...docs]); const d = papers[0] && doc(papers[0]), rev = d && reviewDocument(d), stats = d ? checkDocument(d).findings : [], aud = tables.map(f => auditTable(parseCsv(read(f), basename(f)))), pkg = code.length ? reviewPackage(code.map(f => ({ name: basename(f), text: ex(f) === '.ipynb' ? notebookCode(read(f)).text : read(f) })), files.filter(f => !code.includes(f) && !docs.includes(f)).map(f => basename(f)), docs.map(f => ({ name: basename(f), text: read(f) }))) : null;
    const r = { ...emptyReport(opt.title ?? rev?.meta.title ?? 'Command-line review'), document: rev && { title: rev.meta.title, authors: rev.meta.authors, doi: rev.meta.doi, pages: 1, words: rev.meta.words }, files: files.map(f => ({ name: basename(f), size: statSync(f).size, sha256: createHash('sha256').update(readFileSync(f)).digest('hex'), role: papers.includes(f) ? 'Paper' : tables.includes(f) ? 'Dataset' : code.includes(f) ? 'Code' : used.has(f) ? 'Documentation' : 'Not read' })), designs: rev?.meta.design.map(x => x.label) ?? [], sections: rev?.sections.map(s => s.name) ?? [], findings: [...stats, ...(rev?.findings ?? []), ...aud.flatMap(a => a.findings), ...(pkg?.findings ?? [])].map((f, i) => ({ ...f, id: 'F' + String(i + 1).padStart(3, '0') })), claims: (rev?.claims ?? []).map(c => ({ id: c.id, text: c.text, type: c.type, status: c.status, citation: c.citation })), reproStatus: pkg?.status, coverage: [{ area: 'Paper', done: !!d, detail: d ? `${rev.meta.words} words read` : 'No paper was given' }, { area: 'Statistics', done: !!d, detail: d ? `${stats.length} checks` : 'No paper was given' }, { area: 'Data', done: aud.length > 0, detail: `${aud.length} tables` }, { area: 'Citations', done: false, detail: 'Use check-references --online' }, { area: 'Methodology', done: false, detail: 'Needs a person' }, { area: 'Reproducibility', done: !!pkg, detail: pkg ? 'Code was read, not run' : 'No code was given' }] };
    const f = opt.format ?? 'md', o = { html: toHtml, md: toMarkdown, json: x => JSON.stringify(x, null, 2), csv: x => findingsCsv(x.findings) }[f]; if (!o) die('The format must be html, md, json or csv.'); if (opt.out) { writeFileSync(opt.out, o(r)); console.log(`Wrote ${opt.out} with ${r.findings.length} findings.`); } else console.log(o(r)); break; }
  case '--version': case 'version': console.log(ENGINE_VERSION); break;
  case undefined: case 'help': case '--help': console.log(HELP); break;
  default: die(`Unknown command "${cmd}".\n\n${HELP}`);
}
