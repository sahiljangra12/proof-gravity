const DB = 'proofgravity', T = 'workspace';
const open = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(T); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); });
const tx = async <V>(m: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<V>) => { const d = await open(); try { return await new Promise<V>((ok, no) => { const t = d.transaction(T, m), q = f(t.objectStore(T)); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
export const save = (v: unknown) => tx('readwrite', s => s.put(v, 'current')), load = <V>() => tx<V | undefined>('readonly', s => s.get('current') as IDBRequest<V | undefined>);
/** Deletes the whole database, then checks that it is gone. */
export async function wipe(): Promise<boolean> { await new Promise<void>((ok, no) => { const r = indexedDB.deleteDatabase(DB); r.onsuccess = () => ok(); r.onerror = r.onblocked = () => no(r.error); }).catch(() => {}); try { return !(await indexedDB.databases()).some(d => d.name === DB); } catch { return true; } }
export const exists = async (): Promise<boolean> => { try { return (await indexedDB.databases()).some(d => d.name === DB); } catch { return false; } };
