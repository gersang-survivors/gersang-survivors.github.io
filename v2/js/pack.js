// 原圖來源：① 本機 ..\PNG 資料夾（電腦）② 你自己載入嘅原圖包（.gspk，存喺手機瀏覽器入面）
// 網站本身唔包含任何巨商原圖。
(function () {
  const DB = 'gsv2-art', STORE = 'pack', KEY = 'main';
  const urls = new Map();
  let info = null;

  function idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function get() {
    const db = await idb();
    return new Promise(res => {
      const q = db.transaction(STORE).objectStore(STORE).get(KEY);
      q.onsuccess = () => res(q.result || null);
      q.onerror = () => res(null);
    });
  }
  async function put(blob) {
    const db = await idb();
    return new Promise((res, rej) => {
      const t = db.transaction(STORE, 'readwrite');
      t.objectStore(STORE).put(blob, KEY);
      t.oncomplete = () => res();
      t.onerror = () => rej(t.error);
    });
  }
  async function parse(blob) {
    const head = new Uint8Array(await blob.slice(0, 10).arrayBuffer());
    const magic = String.fromCharCode(...head.slice(0, 6));
    if (magic !== 'GSPK1\n') throw new Error('呢個唔係巨商原圖包（.gspk）');
    const len = new DataView(head.buffer).getUint32(6, true);
    const json = JSON.parse(new TextDecoder().decode(await blob.slice(10, 10 + len).arrayBuffer()));
    const base = 10 + len;
    for (const u of urls.values()) URL.revokeObjectURL(u);
    urls.clear();
    for (const [path, [off, size, mime]] of Object.entries(json.files)) {
      urls.set(path, URL.createObjectURL(blob.slice(base + off, base + off + size, mime || 'image/png')));
    }
    info = { count: urls.size, bytes: blob.size };
    return info;
  }
  // 由手機揀嘅檔案匯入，並儲存落瀏覽器
  async function importFile(file) {
    const r = await parse(file);
    try { await navigator.storage?.persist?.(); } catch (e) { /* 唔支援就算 */ }
    await put(file);
    return r;
  }
  async function init() {
    try { const b = await get(); if (b) return await parse(b); } catch (e) { console.warn(e); }
    return null;
  }
  // 試下本機 ..\PNG 資料夾讀唔讀到
  function probeLocal(path) {
    return new Promise(res => { const i = new Image(); i.onload = () => res(true); i.onerror = () => res(false); i.src = encodeURI(path); });
  }
  async function clear() {
    const db = await idb();
    await new Promise(res => { const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).delete(KEY); t.oncomplete = res; t.onerror = res; });
    urls.clear(); info = null;
  }
  async function blob() { try { return await get(); } catch (e) { return null; } }
  window.Pack = { init, importFile, blob, probeLocal, clear, url: p => urls.get(p), get info() { return info; } };
})();
