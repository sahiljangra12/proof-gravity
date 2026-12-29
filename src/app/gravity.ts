/* Gravity well. Every point is a simulated study of the same question: its distance from the centre is its error.
   Errors are drawn once from a normal distribution and scaled by the standard error, so the picture follows 1/√n exactly. */
export function initGravity(cv: HTMLCanvasElement, slider: HTMLInputElement, out: HTMLElement, pause: HTMLButtonElement) {
  const c = cv.getContext('2d')!, still = matchMedia('(prefers-reduced-motion:reduce)'); let seed = 20270101; const u = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const st = Array.from({ length: 220 }, () => ({ z: Math.abs(Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u())), a: 2 * Math.PI * u() }));
  let run = !still.matches, w = 0, h = 0, shown = +slider.value, last = 0, raf = 0, vis = true, yaw = 0, col = { ink: '', dim: '', blue: '', line: '' };
  const N = (v: number) => Math.round(10 * Math.pow(100, v / 100)), margin = (k: number) => 1.959964 * Math.sqrt(2 / k);
  const read = () => { const k = N(+slider.value); out.textContent = `${k} people per group. 95% of studies land within ${margin(k).toFixed(2)} standard deviations of the truth.`; slider.setAttribute('aria-valuetext', `${k} people per group`); };
  const theme = () => { const s = getComputedStyle(document.documentElement), g = (k: string) => s.getPropertyValue(k).trim(); col = { ink: g('--ink'), dim: g('--dim'), blue: g('--blue'), line: g('--line2') }; };
  const size = () => { const r = Math.min(2, devicePixelRatio || 1); w = cv.clientWidth; h = cv.clientHeight; cv.width = w * r; cv.height = h * r; c.setTransform(r, 0, 0, r, 0, 0); };
  function draw() {
    c.clearRect(0, 0, w, h); const wide = w > 900, cx = wide ? w * .74 : w * .5, cy = wide ? h * .30 : h * .40, S = wide ? Math.min(w * .078, h * .125) : Math.min(w * .1, h * .115), R = 5.2, k = N(shown), depth = 1.05 + .62 * Math.log10(k / 10), tilt = .40, vf = ((wide ? h * .60 : h * .95) - cy) / (S * 1.9 * 2.29 / .52);
    const z = (r: number) => -depth * 1.9 / (r + .42), proj = (r: number, a: number, lift = 0): [number, number, number] => { const x = r * Math.cos(a + yaw), y = r * Math.sin(a + yaw), p = 9 / (9 - y * .9); return [cx + x * S * p, cy + (y * tilt - (z(r) + lift) * vf) * S * p, y]; };
    const ring = (r: number, steps = 96) => { c.beginPath(); for (let i = 0; i <= steps; i++) { const [x, y] = proj(r, i / steps * 6.283185); i ? c.lineTo(x, y) : c.moveTo(x, y); } };
    c.lineWidth = 1; for (let i = 0; i < 26; i++) { const r = .1 + R * Math.pow(i / 25, 1.55); c.globalAlpha = .13 + .5 * Math.exp(-r * .55); c.strokeStyle = col.ink; ring(r); c.stroke(); }
    for (let j = 0; j < 48; j++) { const a = j / 48 * 6.283185; c.beginPath(); for (let i = 0; i <= 26; i++) { const [x, y] = proj(.1 + R * Math.pow(i / 26, 1.6), a); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.globalAlpha = .17; c.stroke(); }
    const scale = R * .92 / margin(10), m = margin(k); c.globalAlpha = 1; c.strokeStyle = col.blue; c.lineWidth = 2; ring(m * scale); c.stroke();
    const pts = st.map(p => { const r = Math.max(.1, p.z / 1.959964 * m * scale); return { r, q: proj(Math.min(r, R * 1.25), p.a, .05) }; }).sort((a, b) => a.q[2] - b.q[2]); for (const { r, q } of pts) { const s = 1.5 + (q[2] + R) / (2 * R) * 1.6; c.globalAlpha = r > m * scale ? .6 : 1; c.fillStyle = r > m * scale ? col.dim : col.ink; c.beginPath(); c.arc(q[0], q[1], s, 0, 6.2832); c.fill(); }
    const [bx, by] = proj(.1, 0), b = Math.max(9, S * .13); c.globalAlpha = 1; c.fillStyle = col.blue; c.fillRect(bx - b / 2 - (.1 * S), by - b / 2, b, b);
  }
  const tick = (t: number) => { raf = 0; const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; const goal = +slider.value, moving = Math.abs(goal - shown) > .05; shown = moving && !still.matches ? shown + (goal - shown) * Math.min(1, dt * 7) : goal; if (run) { yaw += dt * .018; const sc = 5.2 * .92 / margin(10) * margin(N(shown)) / 1.959964; for (const p of st) p.a += dt * .16 / Math.pow(Math.max(.35, p.z * sc), 1.5); } draw(); if ((run || moving) && vis) raf = requestAnimationFrame(tick); };
  const kick = () => { if (!raf && vis) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const lab = () => { pause.textContent = run ? 'Pause motion' : 'Play motion'; pause.setAttribute('aria-pressed', String(!run)); };
  pause.addEventListener('click', () => { run = !run; lab(); kick(); }); slider.addEventListener('input', () => { read(); kick(); }); addEventListener('themechange', () => { theme(); kick(); }); new ResizeObserver(() => { size(); draw(); }).observe(cv); new IntersectionObserver(e => { vis = e[0].isIntersecting; kick(); }).observe(cv); still.addEventListener('change', () => { run = !still.matches; lab(); kick(); });
  theme(); size(); read(); lab(); draw(); kick();
}
