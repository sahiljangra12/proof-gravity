import type { Q } from '../data/methodology';
import { finding } from '../engine/types';
import type { Finding } from '../engine/types';
import { h, put, id } from './dom';
export const ANSWERS = ['Reported', 'Partly reported', 'Not reported', 'Not applicable'] as const;
export type Answer = typeof ANSWERS[number] | 'Not answered';
export type State = Record<string, { a: Answer; note: string }>;
export function checklist(qs: Q[], st: State, onchange: () => void) {
  const areas = [...new Set(qs.map(q => q.area))], prog = h('p', { class: 'dim', 'aria-live': 'polite' }), upd = () => { const k = qs.filter(q => st[q.id] && st[q.id].a !== 'Not answered').length; prog.textContent = `${k} of ${qs.length} answered`; }; upd();
  return h('div', { class: 'cl' }, prog, areas.map(a => h('section', null, h('h3', null, a), qs.filter(q => q.area === a).map(q => { const nm = id('q'), note = h('textarea', { rows: 2, value: st[q.id]?.note ?? '', placeholder: 'Where it is reported, or what is missing', 'aria-label': `Note: ${q.q}`, hidden: !st[q.id], oninput: () => { st[q.id].note = note.value; onchange(); } }); return h('fieldset', null, h('legend', null, q.q), h('p', { class: 'dim small' }, q.why), h('div', { class: 'opts' }, ANSWERS.map(x => h('label', null, h('input', { type: 'radio', name: nm, value: x, checked: st[q.id]?.a === x, onchange: () => { st[q.id] = { a: x, note: note.value }; note.hidden = false; upd(); onchange(); } }), h('span', null, x)))), note); }))));
}
export const checklistFindings = (qs: Q[], st: State): Finding[] => qs.flatMap(q => { const s = st[q.id]; return s && (s.a === 'Not reported' || s.a === 'Partly reported') ? [finding({ area: 'methodology', title: `${s.a}: ${q.q}`, status: 'review', severity: s.a === 'Not reported' ? 'moderate' : 'minor', explanation: `${q.why}${s.note ? ` Reviewer note: ${s.note}` : ''}`, suggestion: 'Ask for this information, or add it to the text.', uncertainty: 'This is the judgement of the person who filled in the checklist.' })] : []; });
export const countAnswers = (qs: Q[], st: State) => ANSWERS.map(a => [a, qs.filter(q => st[q.id]?.a === a).length] as [string, number]);
export function mountDesign(host: HTMLElement, designs: { id: string; name: string }[], get: (id: string) => Q[], onchange: (id: string, qs: Q[], st: State) => void, extra?: (id: string) => Node | null, all: Record<string, State> = {}, start = designs[0].id) {
  const pick = h('select', { id: 'design' }, designs.map(d => h('option', { value: d.id }, d.name))), body = h('div'); pick.value = start; const draw = () => { const st = all[pick.value] ??= {}, qs = get(pick.value); put(body, extra?.(pick.value) ?? null, checklist(qs, st, () => onchange(pick.value, qs, st))); onchange(pick.value, qs, st); }; pick.addEventListener('change', draw); put(host, h('div', { class: 'pick' }, h('label', { htmlFor: 'design' }, 'Study design'), pick), body); draw(); return all;
}
