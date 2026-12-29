import { joinPages, locate, normalise } from './extract.ts';
import type { Doc } from './extract.ts';
import { finding } from './types.ts';
import type { Finding, Location } from './types.ts';

export interface Section { name: string; key: string; start: number; body: number; end: number; location: Location; words: number }
const HEADS: [string, RegExp][] = [
  ['abstract', /abstract|summary/], ['keywords', /key ?words/], ['introduction', /introduction|background(?: and (?:objectives?|significance))?/], ['literature', /(?:literature|related) (?:review|work)|related work|previous work/],
  ['questions', /research questions?|hypothes[ei]s|objectives?|aims?/], ['methods', /(?:materials? and )?methods?(?: and materials?)?|methodology|experimental (?:design|setup|procedures?)|study design|empirical strategy|participants|procedure|data(?: and methods?)?|data sources?|data collection|measures|variables/],
  ['analysis', /statistical (?:analysis|analyses|methods)|data analysis|analysis/], ['results', /results?(?: and discussion)?|findings|experiments?|evaluation/], ['discussion', /(?:general )?discussion(?: and conclusions?)?/],
  ['limitations', /(?:strengths and )?limitations(?: and future (?:work|research))?/], ['conclusions', /conclusions?|concluding remarks|conclusions? and (?:future work|implications)/],
  ['availability', /(?:data|code|materials?)(?:,? (?:and|\/) (?:code|materials?|data))?(?: availability| accessibility| sharing)(?: statement)?|availability of data(?: and materials?)?|open practices(?: statement)?/],
  ['funding', /funding(?: (?:statement|information|sources?))?|financial support|acknowledge?ments?(?: and funding)?/], ['conflicts', /(?:declaration of |statement of )?(?:conflicts? of interests?|competing (?:financial )?interests?|disclosures?|declarations?)(?: statement)?/],
  ['ethics', /ethic(?:s|al)(?: (?:approval|statement|considerations?))?/], ['references', /references|bibliography|literature cited|works cited/], ['supplement', /supplement(?:ary|al)(?: (?:materials?|information))?|appendi(?:x|ces)(?: [a-z0-9])?/],
];
const TITLE: Record<string, string> = { abstract: 'Abstract', keywords: 'Keywords', introduction: 'Introduction', literature: 'Literature review', questions: 'Research questions', methods: 'Methods', analysis: 'Statistical analysis', results: 'Results', discussion: 'Discussion', limitations: 'Limitations', conclusions: 'Conclusions', availability: 'Data and code availability', funding: 'Funding', conflicts: 'Conflicts of interest', ethics: 'Ethics', references: 'References', supplement: 'Supplementary material' };

export function findSections(d: Doc): Section[] {
  const t = joinPages(d), hits: { key: string; name: string; start: number; body: number }[] = [];
  const re = /^[ \t]*(?:#{1,4}[ \t]+|\\(?:sub)*section\*?\{)?((?:\d{1,2}(?:\.\d{1,2})*\.?|[IVX]{1,4}\.)[ \t]+)?([A-Za-z][A-Za-z,&/ -]{2,60}?)[ \t]*(\}|[:.](?=[ \t\n]|$)|(?=\n)|$)/gm; let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const h = m[2].trim().toLowerCase().replace(/&/g, 'and'), rest = t.slice(m.index + m[0].length).split('\n', 1)[0].trim(), inline = rest.length > 0;
    if (inline && !/^(?:abstract|summary|key ?words|funding|conflicts? of interests?|competing interests?|data availability(?: statement)?|code availability|ethics(?: approval| statement)?|limitations)$/.test(h)) continue;
    if (inline && !/[:.]/.test(m[3] ?? '') ) continue;
    const k = HEADS.find(([, r]) => new RegExp(`^(?:${r.source})$`).test(h)); if (k) hits.push({ key: k[0], name: m[2].trim(), start: m.index, body: m.index + m[0].length });
  }
  return hits.map((h, i) => { const end = i + 1 < hits.length ? hits[i + 1].start : t.length; return { name: h.name.length > 2 ? h.name[0].toUpperCase() + h.name.slice(1).toLowerCase() : TITLE[h.key], key: h.key, start: h.start, body: h.body, end, location: locate(d, h.start, h.body), words: (t.slice(h.body, end).match(/\S+/g) ?? []).length }; });
}
export const sectionText = (d: Doc, s: Section[], ...keys: string[]): string => s.filter(x => keys.includes(x.key)).map(x => joinPages(d).slice(x.start, x.end)).join('\n');
export const sectionAt = (s: Section[], pos: number): Section | undefined => s.find(x => pos >= x.start && pos < x.end);

export interface Meta { title?: string; authors?: string; doi?: string; keywords?: string; sampleSizes: { value: number; location: Location }[]; design: { key: string; label: string; location: Location }[]; words: number; pages: number }
const DESIGNS: [string, string, RegExp][] = [
  ['rct', 'Randomised experiment', /randomi[sz]ed (?:controlled |clinical |field )?(?:trial|experiment)|randomly (?:assigned|allocated)/i], ['did', 'Difference-in-differences', /[Dd]ifference[- ]in[- ][Dd]ifferences?|[Dd]iff-in-diff|\bDiD\b/], ['rd', 'Regression discontinuity', /regression discontinuity/i], ['iv', 'Instrumental variables', /instrumental variables?|two[- ]stage least squares|\b2SLS\b/i],
  ['matching', 'Matching', /propensity score|matched (?:controls?|pairs|sample)/i], ['its', 'Interrupted time series', /interrupted time[- ]series/i], ['synth', 'Synthetic control', /synthetic control/i], ['panel', 'Panel data', /panel data|fixed[- ]effects/i], ['meta', 'Meta-analysis', /meta-analy(?:sis|tic)/i], ['review', 'Systematic review', /systematic(?:ally)? review/i],
  ['crosssec', 'Cross-sectional study', /cross-sectional/i], ['longitudinal', 'Longitudinal study', /longitudinal|cohort study|prospective cohort/i], ['survey', 'Survey', /\bsurvey(?:ed|s)?\b|questionnaire/i], ['ml', 'Machine learning', /machine learning|neural network|random forest|deep learning|classifier/i], ['ts', 'Time series', /time[- ]series|ARIMA/i], ['observational', 'Observational study', /observational (?:study|data)|regression/i],
];
export function readMeta(d: Doc, secs: Section[]): Meta {
  const t = joinPages(d), nt = normalise(t), lines = d.pages[0]?.split('\n').map(x => x.trim()).filter(Boolean) ?? [];
  const doi = /10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+[A-Za-z0-9]/.exec(t.slice(0, 6000))?.[0];
  const ti = lines.findIndex((l, i) => i < 12 && l.length > 15 && l.length < 220 && !/^(?:doi|https?:|vol|journal|issn|arxiv|©|copyright|received|published|\d+$)/i.test(l) && !/10\.\d{4}/.test(l));
  const title = ti >= 0 ? lines[ti].replace(/^#+\s*|^\\title\{|\}$/g, '') : undefined, au = lines[ti + 1];
  const authors = au && au.length < 250 && /^[A-Z\p{Lu}]/u.test(au) && !/^(?:abstract|introduction|summary)/i.test(au) && (au.match(/\b\p{Lu}[\p{L}'.-]+/gu) ?? []).length >= 2 && !/[.!?]\s+[A-Z][a-z]+\s+[a-z]+/.test(au) ? au.replace(/^\\author\{|\}$/g, '') : undefined;
  const sampleSizes: Meta['sampleSizes'] = []; const re = /(?<![A-Za-z])[Nn]\s*=\s*(\d{1,3}(?:,\d{3})+|\d+)(?![\d.])/g; let m; while ((m = re.exec(nt)) && sampleSizes.length < 40) { const v = Number(m[1].replace(/,/g, '')); if (!sampleSizes.some(s => s.value === v)) sampleSizes.push({ value: v, location: locate(d, m.index, m.index + m[0].length) }); }
  const refs = secs.find(s => s.key === 'references')?.start ?? t.length;
  const design = DESIGNS.flatMap(([key, label, r]) => { const x = r.exec(t.slice(0, refs)); return x ? [{ key, label, location: locate(d, x.index, x.index + x[0].length) }] : []; });
  return { title, authors, doi, keywords: /key ?words\s*[:.—-]?\s*([^\n]{5,300})/i.exec(t)?.[1], sampleSizes, design, words: (t.match(/\S+/g) ?? []).length, pages: d.pages.length };
}

const ITEMS: [string, string, RegExp, string][] = [
  ['Sample size', 'reporting', /(?<![A-Za-z])[Nn]\s*=\s*\d|\b\d[\d,]*\s+(?:participants|patients|respondents|subjects|observations|households|countries|students|adults|samples|images)/, 'Give the number of units analysed, and how many were excluded.'],
  ['Sample size justification', 'methodology', /power (?:analysis|calculation)|sample size (?:was |were )?(?:calculat|determin|justif|estimat)|statistical power/i, 'Say how the sample size was chosen, or that it was fixed by the available data.'],
  ['Missing data handling', 'methodology', /missing (?:data|values|observations)|imput(?:ed|ation)|complete[- ]case|listwise|attrition|lost to follow/i, 'Say how much data was missing and how it was handled.'],
  ['Selection criteria', 'methodology', /(?:inclusion|exclusion|eligib\w+) criteria|were (?:excluded|eligible|included if)|eligible (?:participants|patients|studies)|we (?:excluded|restricted)/i, 'List who or what was included and excluded, and why.'],
  ['Uncertainty of the estimates', 'reporting', /confidence intervals?|\b9[059]%\s*CI|standard errors?|\bSE\b|credible interval|\bSD\b|standard deviations?/, 'Report confidence intervals or standard errors next to the estimates.'],
  ['Statistical software', 'reproducibility', /\bR (?:version|\d|Core|software)|\bStata\b|\bSPSS\b|\bSAS\b|\bPython\b|\bMATLAB\b|\bJulia\b|statsmodels|scikit-learn|PyTorch|TensorFlow/, 'Name the software and its version.'],
  ['Data availability', 'reproducibility', /data (?:are|is|availability|will be made|can be)\s*(?:statement|publicly|freely|openly|available|accessed|obtained)?|osf\.io|zenodo|figshare|dataverse|dryad/i, 'Say where the data are, or why they cannot be shared.'],
  ['Code availability', 'reproducibility', /code (?:is|are|availability|used|for|to)|github\.com|gitlab\.com|replication (?:package|materials)|analysis scripts?/i, 'Link the analysis code.'],
  ['Limitations', 'reporting', /limitation|caveat|shortcoming/i, 'Discuss what the design cannot show.'],
  ['Funding', 'reporting', /fund(?:ed|ing)|supported by|grant (?:no|number|from)|no (?:external|specific) (?:funding|grant)/i, 'State the funding source, or that there was none.'],
  ['Conflicts of interest', 'reporting', /conflicts? of interest|competing (?:financial )?interests?|declare (?:that )?(?:they have )?no|disclosures?/i, 'State conflicts of interest, or that there are none.'],
  ['Pre-registration', 'reporting', /pre-?regist|registered report|clinicaltrials\.gov|NCT\d{8}|PROSPERO|aspredicted/i, 'Link the registration, or say the study was not preregistered.'],
  ['Robustness or sensitivity analysis', 'methodology', /sensitivity analys|robustness|alternative specification|placebo/i, 'Show whether the main result holds under other reasonable choices.'],
];
export interface ReportItem { label: string; found: boolean; location?: Location; advice: string }
/** Word search for commonly required reporting items. Finding a word is not proof that the item is adequate. */
export function reportingItems(d: Doc, secs: Section[]): ReportItem[] {
  const t = normalise(joinPages(d)), end = secs.find(s => s.key === 'references')?.start ?? t.length, body = t.slice(0, end), after = t.slice(end);
  return ITEMS.map(([label, , re, advice]) => { let m = re.exec(body), o = 0; if (!m && ['Funding', 'Conflicts of interest', 'Data availability', 'Code availability'].includes(label)) { m = re.exec(after); o = end; } return { label, found: !!m, location: m ? locate(d, o + m.index, o + m.index + m[0].length) : undefined, advice }; });
}

export type ClaimType = 'Statistical result' | 'Causal claim' | 'Prediction' | 'Literature-based statement' | 'Hypothesis' | 'Model estimate' | 'Speculation' | 'Interpretation' | 'Direct observation' | 'Expert opinion';
export const CLAIM_TYPES: ClaimType[] = ['Direct observation', 'Statistical result', 'Model estimate', 'Prediction', 'Causal claim', 'Literature-based statement', 'Interpretation', 'Hypothesis', 'Expert opinion', 'Speculation'];
export interface Claim { id: string; text: string; type: ClaimType; location: Location; section?: string; citation?: string; hasNumber: boolean; flags: string[]; evidence: string; contradicts: string; status: 'Not reviewed' | 'Supported' | 'Partly supported' | 'Not supported' | 'Contradicted' }
export const CAUSAL = /\b(?:caus(?:es?|ed|ing|al effect)|leads? to|led to|results? in|resulted in|due to|because of|(?:increases?|increased|reduces?|reduced|improves?|improved|decreases?|decreased|prevents?|prevented|raises?|lowers?|lowered|boosts?|boosted)\s+(?!(?:by|in|from|to|over|and|at|with|among|during|after|significantly|slightly|more|less|only|between|across|as|when|for|or)\b)(?:the\s+)?[a-z]\w+|effects? of|impacts? (?:of|on)|drives?|driven by|contributes? to|protects? against)\b/i;
const STRONG = /\b(?:prov(?:es?|en|ed)|conclusively|undoubtedly|definitively|certainly|always|never|all (?:people|patients|countries|children|adults|women|men)|everyone|guarantees?|clearly (?:shows?|demonstrates?))\b/i;
const CITE = /\[\d+(?:\s*[-,–]\s*\d+)*\]|\((?:[^()]*?\b[A-Z][\p{L}'-]+[^()]*?,?\s*(?:19|20)\d{2}[a-z]?[^()]*?)\)|[A-Z][\p{L}'-]+(?: et al\.?| and [A-Z][\p{L}'-]+)?\s*\((?:19|20)\d{2}[a-z]?\)/u;
export function findClaims(d: Doc, secs: Section[], limit = 80): Claim[] {
  const t = joinPages(d), end = secs.find(s => s.key === 'references')?.start ?? t.length, out: Claim[] = [], stop = /[.!?](?=\s+[A-Z(]|\s*$)|\n[ \t]*\n/g; let m;
  const parts = secs.length ? secs.filter(x => x.start < end).map(x => [x.body, x.end]) : [[0, end]];
  const design = readMeta(d, secs).design, exp = design.some(x => ['rct', 'did', 'rd', 'iv', 'synth', 'its'].includes(x.key));
  for (const [from, to] of parts) { const part = t.slice(from, to), cuts: { 0: string; index: number }[] = []; let a0 = 0; stop.lastIndex = 0; while ((m = stop.exec(part))) { if (/\b(?:vs|al|Fig|Eq|cf|approx|Dr|St)$/i.test(part.slice(Math.max(0, m.index - 7), m.index))) continue; const e = m.index + (m[0][0] === '\n' ? 0 : 1); if (e - a0 < 1500 && m[0][0] !== '\n') cuts.push({ 0: part.slice(a0, e), index: a0 }); a0 = m.index + m[0].length; }
    for (const m of cuts) {
    const s = m[0].replace(/\s+/g, ' ').trim(), words = s.split(' ').length; if (words < 6 || words > 80) continue;
    const at = from + m.index + (m[0].length - m[0].trimStart().length), sec = sectionAt(secs, at), key = sec?.key ?? ''; if (['references', 'funding', 'conflicts', 'keywords', 'ethics'].includes(key)) continue;
    const cite = CITE.exec(s)?.[0], num = /\d/.test(s.replace(CITE, '')), causal = CAUSAL.test(s), stat = /\bp\s*[<=>]|confidence interval|\bCI\b|significan|\bt\s*\(|\bF\s*\(|χ/.test(s);
    const type: ClaimType | null = /\b(?:we (?:hypothesi[sz]e|expect|predict)|hypothes[ie]s)\b/i.test(s) ? 'Hypothesis' : cite && !/\b(?:we|our)\b/i.test(s) ? 'Literature-based statement' : /\b(?:will|forecast|projected|by 20\d\d)\b/i.test(s) && /will|forecast|project/i.test(s) ? 'Prediction' : stat ? 'Statistical result' : causal ? 'Causal claim' : /\b(?:may|might|could|possibly|perhaps)\b/i.test(s) ? 'Speculation' : /\b(?:model|regression|estimate[sd]?|coefficient)\b/i.test(s) && num ? 'Model estimate' : /\b(?:suggests?|indicates?|shows?|demonstrates?|implies|reveals?|confirms?|found|find)\b/i.test(s) ? 'Interpretation' : num && key === 'results' ? 'Direct observation' : null;
    if (!type) continue;
    const flags: string[] = [];
    if (causal && !exp && ['abstract', 'discussion', 'conclusions', 'results', ''].includes(key) && type !== 'Literature-based statement' && !/\bassociat|correlat|\bdo(?:es)? not (?:imply|show|prove)|cannot|limitation/i.test(s)) flags.push('Causal wording, but no design that supports it was found in the text');
    if (STRONG.test(s)) flags.push('Very strong or universal wording');
    if (type === 'Literature-based statement' ? false : /\b(?:studies|research|evidence|literature) (?:has|have|shows?|suggests?|indicates?)\b/i.test(s) && !cite) flags.push('Refers to earlier work without a citation');
    if (key === 'conclusions' && /significan/i.test(s) && !num) flags.push('Reports significance without a size');
    out.push({ id: 'C' + String(out.length + 1).padStart(3, '0'), text: s, type, location: locate(d, at, at + m[0].trim().length), section: sec?.name, citation: cite, hasNumber: num, flags, evidence: '', contradicts: '', status: 'Not reviewed' });
  } }
  if (out.length <= limit) return out;
  const rank = (c: Claim) => c.flags.length * 10 + (['Causal claim', 'Statistical result'].includes(c.type) ? 3 : 0) + (/abstract|conclu/i.test(c.section ?? '') ? 5 : 0);
  return [...out].sort((a, b) => rank(b) - rank(a)).slice(0, limit).sort((a, b) => (a.location.page! - b.location.page!) || (a.location.start! - b.location.start!)).map((c, i) => ({ ...c, id: 'C' + String(i + 1).padStart(3, '0') }));
}

/** Text-level review: numbers in the abstract that the body never repeats, claims to look at, missing items. */
export function reviewDocument(d: Doc): { sections: Section[]; meta: Meta; items: ReportItem[]; claims: Claim[]; findings: Finding[] } {
  const sections = findSections(d), meta = readMeta(d, sections), items = reportingItems(d, sections), claims = findClaims(d, sections), findings: Finding[] = [], t = normalise(joinPages(d));
  const abs = sections.find(s => s.key === 'abstract');
  if (abs) {
    const body = t.slice(0, abs.start) + t.slice(abs.end), have = new Set((body.match(/\d[\d,]*(?:\.\d+)?|\.\d+/g) ?? []).map(x => String(Number(x.replace(/,/g, ''))))), re = /(?:[Nn]\s*=\s*)(\d[\d,]*)|(\d+(?:\.\d+)?)\s*%|=\s*(-?\d*\.\d+)|(?<![\d.,=-]\s?)(\d{2,}(?:\.\d+)?)(?=\s+[a-z]{3,})/g, part = t.slice(abs.start, abs.end), seen = new Set<string>(); let m;
    while ((m = re.exec(part))) { if (m[4] && /^(?:19|20)\d\d$/.test(m[4])) continue; const raw = (m[1] ?? m[2] ?? m[3] ?? m[4]).replace(/,/g, ''), v = String(Math.abs(Number(raw))); if (/^9[059]$/.test(v) && /^\s*%?\s*(?:CI|conf)/i.test(part.slice(m.index + m[0].length))) continue; if (have.has(v) || seen.has(v)) continue; seen.add(v); const dec = (raw.split('.')[1] ?? '').length, alt = [...have].some(h => Number(Number(h).toFixed(dec)) === Number(v)); if (alt) continue;
      findings.push(finding({ area: 'reporting', title: 'Number in the abstract is not repeated in the paper', status: 'review', severity: 'minor', reported: m[0].trim(), explanation: `${m[0].trim()} appears in the abstract, but the same number was not found in the extracted body text.`, suggestion: 'Check it against the results. It may be in a table or figure that was not extracted.', location: locate(d, abs.start + m.index, abs.start + m.index + m[0].length), formula: 'Exact number match after rounding' })); }
  }
  for (const c of claims) for (const f of c.flags) findings.push(finding({ area: 'claims', title: f, status: 'review', severity: f.startsWith('Causal') ? 'moderate' : 'minor', reported: c.text.length > 220 ? c.text.slice(0, 217) + '…' : c.text, explanation: f.startsWith('Causal') ? 'The sentence reads as cause and effect. Regression or correlation alone does not establish that.' : f.startsWith('Very') ? 'Few single studies can support wording this strong.' : f.startsWith('Refers') ? 'A reader cannot trace the statement to a source.' : 'A reader cannot judge importance from significance alone.', suggestion: f.startsWith('Causal') ? 'Use wording such as "was associated with", or explain the identification strategy.' : f.startsWith('Very') ? 'State the scope: which population, period and conditions.' : f.startsWith('Refers') ? 'Add the reference.' : 'Add the estimate and its interval.', location: c.location, uncertainty: 'Found by word matching. It can miss context.' }));
  if (meta.words > 800) for (const i of items) if (!i.found) findings.push(finding({ area: 'reporting', title: `${i.label}: not found in the text`, status: 'review', severity: 'minor', explanation: 'No wording for this item was found. It may be in a supplement, a figure or phrased differently.', suggestion: i.advice }));
  return { sections, meta, items, claims, findings };
}
