import type { Finding } from '../engine/types';
import type { Loaded } from './files';
import { openPdf } from './files';
import { button, h, put, say } from './dom';
/** Shows a PDF page, or plain text, and marks the passage behind a finding. */
export function viewer() {
  const stage = h('div', { class: 'stage' }), label = h('span', { 'aria-live': 'polite' }), prev = button('Previous', () => go(page - 1)), next = button('Next', () => go(page + 1)), bar = h('div', { class: 'row vbar' }, prev, label, next), el = h('div', { class: 'viewer' }, bar, stage);
  let f: Loaded | null = null, pdf: any = null, page = 1, mark: [number, number] | null = null, job = 0;
  async function go(p: number, m: [number, number] | null = null) {
    if (!f?.doc) return; const n = f.doc.pages.length; page = Math.max(1, Math.min(n, p)); mark = m; const my = ++job; label.textContent = f.pdf ? `Page ${page} of ${n}` : f.name; prev.hidden = next.hidden = !f.pdf || n < 2; prev.disabled = page === 1; next.disabled = page === n;
    if (!f.pdf) { const t = f.doc.pages[0], body = h('div', { class: 'plain', tabIndex: 0, role: 'region', 'aria-label': 'Document text' }); if (m) { const k = h('mark', null, t.slice(m[0], m[1])); body.append(t.slice(0, m[0]), k, t.slice(m[1])); put(stage, body); body.scrollTop = k.offsetTop - body.clientHeight / 3; } else { body.append(t); put(stage, body); } return; }
    pdf ??= await openPdf(f.pdf); if (my !== job) return; const pg = await pdf.getPage(page), w = Math.max(280, stage.clientWidth || 600), v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: w / v0.width }), r = Math.min(2.5, devicePixelRatio || 1), c = h('canvas', { width: Math.floor(v.width * r), height: Math.floor(v.height * r), role: 'img' }); c.setAttribute('aria-label', `Page ${page} of ${f.name}`); c.style.cssText = 'width:100%;display:block'; await pg.render({ canvas: c, viewport: v, transform: r === 1 ? undefined : [r, 0, 0, r, 0, 0] }).promise; if (my !== job) return;
    const layer = h('div', { class: 'sheet' }, c); if (mark) for (const b of f.boxes![page - 1]) if (b.s < mark[1] && b.e > mark[0]) { const L = b.e - b.s || 1, a = Math.max(0, mark[0] - b.s) / L, z = Math.min(L, mark[1] - b.s) / L; layer.append(h('span', { class: 'hl', style: `left:${(b.x + b.w * a) * 100}%;top:${b.y * 100}%;width:${b.w * (z - a) * 100}%;height:${b.h * 100}%` })); }
    put(stage, layer, h('details', { class: 'ptext' }, h('summary', null, 'Extracted text of this page'), h('div', { class: 'plain' }, f.doc.pages[page - 1]))); layer.querySelector('.hl')?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  }
  return { el, async load(x: Loaded | null) { await pdf?.loadingTask?.destroy?.(); pdf = null; f = x; page = 1; if (!x) { job++; put(stage, h('p', { class: 'dim' }, 'Add a paper to see it here.')); bar.hidden = true; } else { bar.hidden = false; await go(1); } }, show(x: Finding) { const l = x.location; if (l?.page) { void go(l.page, l.start !== undefined ? [l.start, l.end!] : null); say(`Showing page ${l.page}`); } }, get file() { return f; }, refresh: () => void go(page, mark) };
}
