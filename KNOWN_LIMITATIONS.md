# Known limitations

- Accuracy on real published papers is unknown.
- PDF text is read in the order in which it is stored. Tables, columns, footnotes and equations can be scrambled, and numbers in table cells are often missed. There is no text recognition for scans.
- Word files lose their table layout and have no page numbers.
- Stata .dta and SPSS .sav files are not supported.
- Section, claim, design and reporting rules match English word patterns. They miss context and make mistakes in both directions.
- Results are compared across the abstract and body by number only. Numbers are not compared between tables.
- The strictest verdict assumes that the printed numbers belong together and that the default two-sided test was used, unless words nearby say otherwise.
- Reference lookups depend on three public services and their limits. Many books and reports are not registered there.
- Nothing is executed, so ProofGravity never reports a result as "computationally reproduced".
- No AI model has been evaluated.
- The PDF export uses the browser's print window. How well headings are tagged depends on the browser.
- Accessibility was checked with axe and by keyboard, not with screen readers or by people with disabilities. Phones were simulated, not tested on devices.
- The Content-Security-Policy is set in the page, because GitHub Pages does not allow custom headers. It cannot stop the site from being framed.
