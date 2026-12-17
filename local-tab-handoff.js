/**
 * local-tab-handoff — Zero-dependency ephemeral IndexedDB Blob/File handoff
 * Pass binary files between pages in a multi-page web app with 0 bytes uploaded.
 * MIT License — Extracted from https://papertape.org
 */
const DEFAULT_DB = "local_tab_handoff_v1";
const STORE = "handoff";

function openDB(dbName = DEFAULT_DB) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Save a Blob/File locally and navigate to targetUrl (?handoff=1). */
export async function handoffFile(blob, filename, targetUrl, opts = {}) {
  const db = await openDB(opts.dbName);
  const key = opts.key || "pending";
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(
      { blob, filename: filename || "file.bin", mime: blob.type || "", ts: Date.now() },
      key
    );
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
  const sep = targetUrl.includes("?") ? "&" : "?";
  window.location.href = `${targetUrl}${sep}handoff=1`;
}

/** Pop and immediately delete the pending File on arrival (respects TTL). */
export async function receiveHandoff(opts = {}) {
  const ttlMs = opts.ttlMs ?? 300000; // 5 min default
  const key = opts.key || "pending";
  const db = await openDB(opts.dbName);
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    const req = store.get(key);
    req.onsuccess = () => {
      const rec = req.result;
      store.delete(key);
      tx.oncomplete = () => db.close();
      if (!rec || !rec.blob || Date.now() - (rec.ts || 0) > ttlMs) return resolve(null);
      resolve(new File([rec.blob], rec.filename, { type: rec.mime || rec.blob.type }));
    };
    req.onerror = () => { db.close(); resolve(null); };
  });
}

/** Automatically inject the received File into the first matching <input type="file">. */
export async function autoAttachHandoff(selector = 'input[type="file"]', opts = {}) {
  if (!/[?&]handoff=1\b/.test(window.location.search)) return null;
  const file = await receiveHandoff(opts);
  if (!file) return null;
  const input = document.querySelector(selector);
  if (!input) return file;
  const dt = new DataTransfer();
  dt.items.add(file);
  input.files = dt.files;
  input.dispatchEvent(new Event("change", { bubbles: true }));
  return file;
}
