import { auditTable } from '../engine/data';
addEventListener('message', (e: MessageEvent) => { try { postMessage({ k: e.data.k, audit: auditTable(e.data.t) }); } catch (x) { postMessage({ k: e.data.k, error: String((x as Error).message) }); } });
