# ProofGravity

**Bringing claims back to evidence.** A division of Sahil Lab.

Website: https://sahiljangra12.github.io/proof-gravity/

ProofGravity checks whether the numbers, data, references and methods in a paper hold together. It runs in the browser. Files are not uploaded, and uploaded code is never run.

It shows whether printed numbers agree with each other. It does not show whether a study is true, and a discrepancy is not evidence of misconduct.

## What it does

- Recomputes printed t, F, χ², r and z results, coefficients, intervals and percentages, with rounding taken into account
- Offers 14 calculators with formulas, assumptions and limits
- Audits datasets (CSV, TSV, XLSX, JSON, Parquet)
- Compares references with Crossref, DataCite and Europe PMC, retractions included, after the user agrees
- Reads replication packages for gaps, and compares published with rerun results
- Provides checklists, a causal graph builder, ML checks, screening and meta-analysis
- Exports reports as PDF (print), HTML, Markdown, JSON, CSV and BibTeX

## Run it

```bash
npm ci
npm run dev                     # local site
npm test                        # unit and scientific tests
npm run build && npm run serve  # http://localhost:4322/proof-gravity/
npm run e2e                     # browser tests
pip install -r validation/python/requirements.txt
python validation/python/make_reference.py --check   # recompute the references with SciPy and statsmodels
```

## Command line

Needs Node 22.18 or newer. Runs offline, except `--online`.

```bash
node cli/proofgravity.mjs check-statistics examples/sample-paper.txt
node cli/proofgravity.mjs check-data examples/sample-data.csv
node cli/proofgravity.mjs compare-results examples/expected.csv examples/observed.csv
node cli/proofgravity.mjs check-references examples/references.bib --online
node cli/proofgravity.mjs generate-report examples --format html --out report.html
node cli/proofgravity.mjs validate public/examples/verification-record.json
```

## Where things are

| Folder | Content |
| --- | --- |
| `src/engine` | All calculations and rules, without any browser code |
| `src/app`, `src/pages` | Interface |
| `src/data` | Library, checklists, case studies, benchmark, calendar, verified references |
| `cli` | Command-line tool, uses the same engine |
| `validation` | Independent Python references and test documents |
| `tests` | Unit, scientific and browser tests |
| `research/protocols` | 2027 study protocols |

See [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md), [SCIENTIFIC_VALIDATION.md](SCIENTIFIC_VALIDATION.md) and [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md).
