// IndexedDB offline queue for the kiosk (Phase 4).
// Queue entry: { id, employee_id, name, pin_hash, time (original scan time), kiosk_id, pose, clock_offset_ms }
const OfflineQueue = (() => {
  const DB_NAME = "oras-kiosk";
  const STORES = ["queue", "employees", "meta"];
  let dbp = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 2);
      req.onupgradeneeded = () => {
        const db = req.result;
        STORES.forEach((s) => { if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: s === "meta" ? "k" : "id" }); });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbp;
  }

  async function tx(store, mode, fn) {
    const db = await open();
    return await new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      const out = fn(t.objectStore(store));
      t.oncomplete = () => resolve(out && out.result !== undefined ? out.result : out);
      t.onerror = () => reject(t.error);
    });
  }

  return {
    add(entry) {
      entry.id = entry.id || (crypto.randomUUID ? crypto.randomUUID() : "q-" + Date.now() + "-" + Math.random().toString(16).slice(2));
      return tx("queue", "readwrite", (s) => s.put(entry)).then(() => entry);
    },
    async all() {
      const r = await tx("queue", "readonly", (s) => s.getAll());
      return (r || []).sort((a, b) => String(a.time).localeCompare(String(b.time)));
    },
    remove(id) { return tx("queue", "readwrite", (s) => s.delete(id)); },
    count() { return tx("queue", "readonly", (s) => s.count()); },

    saveEmployees(list) {
      return tx("employees", "readwrite", (s) => { s.clear(); (list || []).forEach((e) => s.put({ id: e.id, name: e.name, pin_hash: e.pin_hash, active: e.active })); });
    },
    employees() { return tx("employees", "readonly", (s) => s.getAll()); },

    setMeta(k, v) { return tx("meta", "readwrite", (s) => s.put({ k, v })); },
    async getMeta(k) { const r = await tx("meta", "readonly", (s) => s.get(k)); return r ? r.v : null; },

    async persist() {
      try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch (e) {}
      return false;
    },
  };
})();
