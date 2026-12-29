# Test coverage

Targets from the brief against what exists. Counts are cases, not a measure of accuracy.

| Area | Target | Done | Where |
| --- | --- | --- | --- |
| Statistical calculations | 500 | 787 reference cases (P-values, quantiles, tests, intervals, ratios, power, adjustments, pooling, summaries) | `reference.test.ts` |
| Rounding and tolerance | 100 | 187 (percentages, GRIM, printed P-values), plus 800 labelled sentences | `cases.test.ts`, `corpus.test.ts` |
| Dataset validation | 100 | 100 tables compared with pandas, plus behaviour tests | `cases.test.ts` |
| Citation parsing and matching | 100 | 120 references in five formats, plus 17 matching and lookup tests | `cases.test.ts` |
| Document extraction | 50 | 32 text tests, and PDF, Word, Excel and Parquet files made with other software. **Below target** | `cases.test.ts`, `site.spec.ts` |
| Machine learning metrics | 50 | 55 compared with scikit-learn | `reference.test.ts` |
| Reproducibility examples | 25 | 6. **Below target** | `cases.test.ts`, `content.test.ts` |
| Complete review demonstrations | 25 | 1 full sample investigation and 10 case studies. **Below target** | `content.test.ts`, `site.spec.ts` |

Every worked example in the library, every numeric benchmark answer and every case study is recomputed by `content.test.ts`.
