// Refreshes the public metadata of the works cited on this site. Sends DOIs only. Keeps the old record when a request fails.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fromCrossref } from '../src/engine/citations.ts';
const list = JSON.parse(readFileSync('src/data/refs-list.json', 'utf8')), path = 'src/data/refs.json', old = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : { items: {} };
const items = {}, failed = []; const wait = ms => new Promise(r => setTimeout(r, ms));
for (const [key, doi] of Object.entries(list)) {
  let rec = null; for (let a = 0; a < 3 && !rec; a++) { try { const r = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doi)}?mailto=164355258%2Bsahiljangra12@users.noreply.github.com`, { signal: AbortSignal.timeout(20000) }); if (r.ok) rec = fromCrossref((await r.json()).message); else if (r.status === 404) break; } catch {} if (!rec) await wait(1500 * (a + 1)); }
  if (rec) { delete rec.score; rec.title = rec.title.replace(/<[^>]+>/g, '').replace(/\s+/g, ' '); items[key] = rec; } else { failed.push(key); if (old.items[key]) items[key] = old.items[key]; } await wait(400);
}
const same = JSON.stringify(items) === JSON.stringify(old.items), missing = Object.keys(list).filter(k => !items[k]);
writeFileSync(path, JSON.stringify({ checked: new Date().toISOString(), source: 'Crossref REST API', failed, items }, null, 1) + '\n'); console.log(`${Object.keys(items).length} records, ${failed.length} requests failed (${failed}), ${same ? 'no change' : 'changed'}`); if (missing.length) { console.error('No record for', missing); process.exit(1); }
