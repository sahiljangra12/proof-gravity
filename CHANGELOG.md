# Changelog

## Engine 1.1.0 (31 December 2026)

Tests printed in tables are now checked. Before this, `t(28) = 0.50, p = .003` was flagged in a sentence and passed over in silence in a table. The checker reads tab-separated, Markdown, LaTeX, Word, web page and simple PDF tables, names the row and columns it used, and lists rows it could not match. Every check now ends with what was read and what was not. The command line reads LaTeX the same way as the site.

## 30 December 2026

Light and dark switch in the header. Search covers every page and forgives a typing slip. Chart labels stay clear of the heading, and the About page fits, on very small phones.

## 1.1.0 (29 December 2026)

- New shared design with Sahil Labs and the other seven labs: a new logo, one typeface (Mona Sans), one header, menu and footer, one set of buttons and greys, and dark as the default. Layouts were checked from 320 to 2560 pixels. Data, calculations and page addresses are unchanged.

## 1.0.1 (29 December 2026)

- Fixed: short identifiers in a pasted reference list were dropped without a message.
- References that are only an identifier now show the title that was found.

## 1.0.0 (29 December 2026)

First release.
