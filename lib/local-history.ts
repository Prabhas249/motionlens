"use client";

/**
 * Runs made without an account are kept here, in the visitor's own browser
 * (IndexedDB, so multi-MB storyboards fit). Nothing leaves the device; clearing
 * site data clears them. Signed-in runs live in the database as before.
 */
export type LocalRun = {
  id: string; // always starts with "local-"
  title: string;
  mode: string;
  created_at: string;
  blueprint: unknown;
  frames?: unknown[];
  code?: Record<string, string>;
};

const DB = "motionlens";
const STORE = "runs";
const KEEP = 40;

export const isLocalId = (id: string | null | undefined) => !!id && id.startsWith("local-");
export const newLocalId = () => `local-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("no indexedDB"));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).finally(() => db.close());
}

export async function listLocal(): Promise<LocalRun[]> {
  try {
    const all = await tx("readonly", (s) => s.getAll() as IDBRequest<LocalRun[]>);
    return all.sort((a, b) => b.created_at.localeCompare(a.created_at));
  } catch {
    return [];
  }
}

export async function getLocal(id: string): Promise<LocalRun | null> {
  try {
    return ((await tx("readonly", (s) => s.get(id))) as LocalRun | undefined) ?? null;
  } catch {
    return null;
  }
}

/** Save or merge into a run, then trim the oldest past KEEP. */
export async function putLocal(run: Partial<LocalRun> & { id: string }): Promise<void> {
  try {
    const prev = await getLocal(run.id);
    const next = { ...prev, ...run, code: { ...prev?.code, ...run.code } } as LocalRun;
    await tx("readwrite", (s) => s.put(next));
    const all = await listLocal();
    for (const old of all.slice(KEEP)) await deleteLocal(old.id);
    window.dispatchEvent(new Event("history-updated"));
  } catch {
    /* private mode or storage full: the run still shows, it just isn't kept */
  }
}

export async function deleteLocal(id: string): Promise<void> {
  try {
    await tx("readwrite", (s) => s.delete(id));
  } catch {
    /* ignore */
  }
}
