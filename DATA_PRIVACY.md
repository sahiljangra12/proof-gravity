# Data and security

- Files are read in the browser. There is no server, account or analytics.
- The page's Content-Security-Policy blocks connections except to this site, Crossref, DataCite and Europe PMC. `connect-src` is the enforcement, `tests/e2e/site.spec.ts` (test 11) is the check.
- References are sent only after the user ticks a box: identifiers, or title, first author and year.
- "Keep this workspace" stores files in IndexedDB (`proofgravity`). It is off by default. "Clear workspace" deletes the database and verifies that (test 12).
- File type is checked by content, size is limited, and slow files are stopped after 45 to 90 seconds. Archives that unpack to more than 400 MB are refused.
- Document text is inserted as text, never as HTML (test 17). CSV exports neutralise spreadsheet formulas.
- Workflows use read-only tokens unless a job needs more, pinned actions and a guard that stops them in any other repository.
