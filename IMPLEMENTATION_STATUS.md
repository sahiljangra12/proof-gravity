# Implementation status

Version 1.0.0, 29 December 2026. "Tested" means that an automated test covers it. Limits are in KNOWN_LIMITATIONS.md.

| # | Deliverable | Status | Files | Test |
| --- | --- | --- | --- | --- |
| 1 | Own repository | Done | this repository | `scripts/guard.sh` |
| 2 | Visual identity | Done | `public/branding` | by eye |
| 3 | Website | Done | `src/pages` | e2e 13, accessibility, widths |
| 4 | Workspace | Done | `src/app/workspace.ts` | e2e 01 to 03, 09, 12 |
| 5 | Document reading | Partial: no scans, no table structure | `src/app/files.ts` | e2e 01, 05, 16 |
| 6 | Consistency engine | Done for the supported forms | `src/engine/stats.ts`, `extract.ts` | reference, corpus, cases |
| 7 | Calculators | Done, 14 | `src/engine/calc.ts` | reference, e2e 06 |
| 8 | Dataset auditor | Done | `src/engine/data.ts` | cases, e2e 05 |
| 9 | Methodology | Done, 12 designs | `src/data/methodology.ts` | e2e 09 |
| 10 | Causal review | Done | `src/engine/dag.ts` | cases, e2e |
| 11 | ML evaluation | Done | `src/engine/ml.ts` | reference, e2e |
| 12 | Citations | Done with three services. Semantic Scholar, OpenAlex and PubMed are not used | `src/engine/citations.ts` | cases, e2e 07, 08, 14 |
| 13 | Claims and evidence | Done, verdicts by a person | `src/app/claimview.ts` | e2e |
| 14 | Reproducibility | Done without running code | `src/engine/repro.ts` | cases, e2e 15 |
| 15 | Evidence synthesis | Done for screening and pooling | `src/engine/meta.ts` | reference, e2e |
| 16 | AI benchmark | Infrastructure done, no model evaluated | `src/data/benchmark.ts` | content, e2e |
| 17 | Reports | Done, PDF through the print window | `src/engine/report.ts` | cases, e2e 09, 10 |
| 18 | Methods library | Done, 20 articles | `src/data/library.ts` | content |
| 19 | Case studies | Done, 10 | `src/data/cases.ts` | content |
| 20 | Integrity policy | Done | `/standards/` | by eye |
| 21 | Validation suite | Done | `validation`, `tests` | runs on every push |
| 22 | Reference benchmarks | Partly below target, see STATISTICAL_TEST_COVERAGE.md | `validation/fixtures` | same |
| 23 | Automation | Done, two scheduled jobs | `.github/workflows` | see AUTOMATION_STATUS.md |
| 24 | Calendar | Done, 12 protocols | `research/protocols` | content |
| 25 | ReplicAudit | Linked, not changed. No documented public interface for a handoff was found | `/about/`, `/reproduce/` | link only |
| 26 | Integration schema | Done | `public/schema`, `docs/integration` | command line |
| 27 | Privacy and security | Done | DATA_PRIVACY.md | e2e 11, 12, 17 |
| 28 | Accessibility | axe finds nothing in 25 pages, two themes, two sizes | `tests/e2e` | e2e |
| 29 | Performance | Measured | BENCHMARK_RESULTS.md | Lighthouse |
| 30 | Recovery | Documented | DEPLOYMENT_STATUS.md | not rehearsed |
| 33 | Cost | 0 per month | DEPLOYMENT_STATUS.md | |
| 34 | Isolation | Only this repository was written to | `scripts/guard.sh` | guard |
