# Architecture

Astro builds static pages. Each page loads only its own script. `src/engine` holds pure TypeScript without browser or network code, except `lookup()`, which receives the fetch function from its caller. The command-line tool and the tests import the same files.

- PDF: PDF.js in its own worker. Word: Mammoth, text only. Excel: own reader on top of fflate and the browser's XML parser. Parquet: hyparquet.
- Large tables are audited in a Web Worker.
- A finding (`src/engine/types.ts`) carries the reported value, inputs, formula, recalculated value, rounding range, assumptions, location, verdict and severity.
- Reports are built once as 21 blocks (`report.ts`) and written in every format from there.

DuckDB, React and a separate package per module were considered and left out. The tables fit in memory, and one engine folder is easier to keep consistent.
