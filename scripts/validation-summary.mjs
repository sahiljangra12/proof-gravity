// Turns the last unit-test run into the figures shown on the Standards page. Run after: npx vitest run
import { readFileSync, writeFileSync } from 'node:fs';
const r = JSON.parse(readFileSync('test-results/unit.json', 'utf8')); if (!r.success && !process.argv.includes('--allow-failures')) { console.error('the test run did not succeed'); process.exit(1); }
const g = {}; let passed = 0, failed = 0, skipped = 0;
for (const f of r.testResults) for (const t of f.assertionResults) { const k = f.name.endsWith('reference.test.ts') ? t.ancestorTitles[0] : f.name.split('/').pop().replace('.test.ts', ''); (g[k] ??= [0, 0]); if (t.status === 'passed') { passed++; g[k][0]++; } else if (t.status === 'failed') { failed++; g[k][1]++; } else skipped++; }
writeFileSync('src/data/validation.json', JSON.stringify({ date: new Date().toISOString().slice(0, 10), total: passed + failed + skipped, passed, failed, skipped, groups: g }, null, 1) + '\n'); console.log({ passed, failed, skipped, g });
