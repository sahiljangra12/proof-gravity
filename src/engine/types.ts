export const ENGINE_VERSION = '1.1.0';
export type Status = 'consistent' | 'consistent-rounding' | 'potential' | 'discrepancy' | 'extraction' | 'unsupported' | 'insufficient' | 'review';
export const STATUS: Record<Status, { label: string; meaning: string }> = {
  consistent: { label: 'Consistent', meaning: 'The reported numbers agree with each other as printed.' },
  'consistent-rounding': { label: 'Consistent within rounding', meaning: 'The numbers differ, but rounding of the printed values explains the difference.' },
  potential: { label: 'Potential inconsistency', meaning: 'The numbers do not agree under the default reading. Another reading could explain it.' },
  discrepancy: { label: 'Confirmed numerical discrepancy', meaning: 'No value inside the rounding range gives the reported number. This is arithmetic, not evidence of misconduct.' },
  extraction: { label: 'Extraction uncertainty', meaning: 'The text could not be read reliably. Check the numbers against the document.' },
  unsupported: { label: 'Unsupported statistical method', meaning: 'The text describes a procedure this engine does not recompute.' },
  insufficient: { label: 'Insufficient information', meaning: 'A number needed for the check is not reported.' },
  review: { label: 'Human review required', meaning: 'A person has to judge this. The tool only points to it.' },
};
export type Severity = 'critical' | 'major' | 'moderate' | 'minor' | 'info' | 'unresolved' | 'insufficient';
export const SEVERITY: Record<Severity, string> = { critical: 'Critical confirmed discrepancy', major: 'Major concern', moderate: 'Moderate concern', minor: 'Minor reporting issue', info: 'Informational', unresolved: 'Unresolved', insufficient: 'Insufficient information' };
export interface Location { file?: string; page?: number; line?: number; section?: string; /** table, row and columns */ cell?: string; quote?: string; start?: number; end?: number }
export interface Finding {
  id: string; area: 'statistics' | 'data' | 'citations' | 'methodology' | 'claims' | 'reproducibility' | 'reporting' | 'ml';
  title: string; status: Status; severity: Severity;
  reported?: string; inputs?: string; formula?: string; recalculated?: string; range?: string; difference?: string;
  assumptions?: string; explanation: string; suggestion?: string; uncertainty?: string; location?: Location; note?: string;
}
let n = 0; export const resetIds = () => { n = 0; };
export const finding = (f: Omit<Finding, 'id'>): Finding => ({ id: 'F' + String(++n).padStart(3, '0'), ...f });
