/* BT TOEIC — Unified 3-Tier JSON File Database Engine (Server API -> Direct Disk File Handle -> Static JSON + Local Cache) */
window.BT_TOEIC_JSON_DB = (function () {
  "use strict";

  const IDB_NAME = "bt_toeic_json_handles_v2";
  const IDB_STORE = "handles";

  function isAdminUser() {
    return Boolean(window.BT_TOEIC_AUTH && window.BT_TOEIC_AUTH.isAdmin && window.BT_TOEIC_AUTH.isAdmin());
  }

  function openHandleDb() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) return reject(new Error("No IndexedDB"));
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveHandle(key, handle) {
    try {
      const db = await openHandleDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).put(handle, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch (_) {
      return false;
    }
  }

  async function loadHandle(key) {
    try {
      const db = await openHandleDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(IDB_STORE, "readonly");
        const req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch (_) {
      return null;
    }
  }

  async function clearHandle(key) {
    try {
      const db = await openHandleDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch (_) {
      return false;
    }
  }

  async function readFromFileHandle(handle) {
    const file = await handle.getFile();
    const text = await file.text();
    if (!text.trim()) return {};
    return JSON.parse(text);
  }

  async function writeToFileHandle(handle, data) {
    const writable = await handle.createWritable();
    await writable.write(JSON.stringify(data, null, 2) + "\n");
    await writable.close();
  }

  function createStore(config) {
    const name = config.name; // e.g. "videos", "phrasebook", "speaking-custom", "daily-routine"
    const fileName = `${name}.json`;
    const staticUrl = `data/${fileName}`;
    const apiUrl = `/api/db/${name}`;
    const localKey = config.localKey || `bt_toeic_db_${name}_v1`;
    const normalize = typeof config.normalize === "function" ? config.normalize : (x) => x || {};

    const store = {
      name,
      fileName,
      staticUrl,
      apiUrl,
      data: normalize({}),
      mode: "loading", // "server" | "file-handle" | "local"
      fileHandle: null,
      fileHandleName: "",
      needsPermission: false,
      dirtyOnDisk: false
    };

    function readLocal() {
      try {
        const raw = localStorage.getItem(localKey);
        if (!raw) return null;
        return normalize(JSON.parse(raw));
      } catch (_) {
        return null;
      }
    }

    function writeLocal(data) {
      try {
        localStorage.setItem(localKey, JSON.stringify(data));
      } catch (_) {}
    }

    async function load() {
      // Tier 1: Node local server API (/api/db/:name)
      if (window.location.protocol === "http:" || window.location.protocol === "https:") {
        try {
          const resp = await fetch(apiUrl, { cache: "no-store" });
          if (resp.ok && (resp.headers.get("content-type") || "").includes("application/json")) {
            const json = await resp.json();
            store.data = normalize(json);
            store.mode = "server";
            store.dirtyOnDisk = false;
            writeLocal(store.data);
            return store.data;
          }
        } catch (_) {
          /* Not running node server.js */
        }
      }

      // Tier 2: Previously connected FileSystemFileHandle (Chrome/Edge desktop)
      if ("showOpenFilePicker" in window) {
        const handle = await loadHandle(`file_${name}`);
        if (handle) {
          try {
            const perm = await handle.queryPermission({ mode: "readwrite" });
            store.fileHandle = handle;
            store.fileHandleName = handle.name || fileName;
            if (perm === "granted") {
              store.data = normalize(await readFromFileHandle(handle));
              store.mode = "file-handle";
              store.needsPermission = false;
              store.dirtyOnDisk = false;
              writeLocal(store.data);
              return store.data;
            } else {
              store.needsPermission = true;
            }
          } catch (_) {
            await clearHandle(`file_${name}`);
          }
        }
      }

      // Tier 3: Static data/<name>.json + localStorage cache
      let staticData = null;
      try {
        const resp = await fetch(staticUrl, { cache: "no-store" });
        if (resp.ok) {
          staticData = normalize(await resp.json());
        }
      } catch (_) {}

      const cachedData = readLocal();
      if (cachedData && staticData) {
        const cTime = Date.parse(cachedData.updatedAt) || 0;
        const sTime = Date.parse(staticData.updatedAt) || 0;
        if (cTime > sTime) {
          store.data = cachedData;
          store.dirtyOnDisk = true;
        } else {
          store.data = staticData;
          store.dirtyOnDisk = false;
        }
      } else if (staticData) {
        store.data = staticData;
        store.dirtyOnDisk = false;
      } else if (cachedData) {
        store.data = cachedData;
        store.dirtyOnDisk = true;
      } else {
        store.data = normalize({});
        store.dirtyOnDisk = false;
      }

      store.mode = "local";
      writeLocal(store.data);
      return store.data;
    }

    async function save(nextData) {
      if (!isAdminUser()) {
        return { ok: false, persistedToDisk: false, reason: "readonly" };
      }
      if (nextData) store.data = normalize(nextData);
      store.data.updatedAt = new Date().toISOString();
      writeLocal(store.data);

      if (store.mode === "server") {
        try {
          const resp = await fetch(apiUrl, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(store.data)
          });
          if (!resp.ok) throw new Error("HTTP " + resp.status);
          store.dirtyOnDisk = false;
          return { ok: true, persistedToDisk: true };
        } catch (_) {
          store.mode = "local";
          store.dirtyOnDisk = true;
          return { ok: false, persistedToDisk: false };
        }
      }

      if (store.mode === "file-handle" && store.fileHandle) {
        try {
          let perm = await store.fileHandle.queryPermission({ mode: "readwrite" });
          if (perm !== "granted") {
            perm = await store.fileHandle.requestPermission({ mode: "readwrite" });
          }
          if (perm === "granted") {
            await writeToFileHandle(store.fileHandle, store.data);
            store.needsPermission = false;
            store.dirtyOnDisk = false;
            return { ok: true, persistedToDisk: true };
          }
        } catch (_) {
          store.mode = "local";
          store.needsPermission = true;
          store.dirtyOnDisk = true;
          return { ok: false, persistedToDisk: false };
        }
      }

      store.dirtyOnDisk = true;
      return { ok: true, persistedToDisk: false };
    }

    async function connectFile() {
      if (!isAdminUser()) return { ok: false, reason: "readonly" };
      if (!("showOpenFilePicker" in window)) {
        return { ok: false, reason: "unsupported" };
      }
      try {
        if (store.fileHandle && store.needsPermission) {
          const perm = await store.fileHandle.requestPermission({ mode: "readwrite" });
          if (perm === "granted") {
            const diskData = normalize(await readFromFileHandle(store.fileHandle));
            if (store.dirtyOnDisk) {
              await writeToFileHandle(store.fileHandle, store.data);
            } else {
              store.data = diskData;
              writeLocal(store.data);
            }
            store.mode = "file-handle";
            store.needsPermission = false;
            store.dirtyOnDisk = false;
            return { ok: true, fileName: store.fileHandleName };
          }
        }

        const [handle] = await window.showOpenFilePicker({
          multiple: false,
          types: [
            {
              description: `JSON Database (${fileName})`,
              accept: { "application/json": [".json"] }
            }
          ]
        });
        if (!handle) return { ok: false, reason: "cancelled" };

        const perm = await handle.requestPermission({ mode: "readwrite" });
        if (perm !== "granted") return { ok: false, reason: "denied" };

        const diskData = normalize(await readFromFileHandle(handle));
        store.fileHandle = handle;
        store.fileHandleName = handle.name || fileName;
        store.mode = "file-handle";
        store.needsPermission = false;
        await saveHandle(`file_${name}`, handle);

        if (store.dirtyOnDisk) {
          await writeToFileHandle(handle, store.data);
          store.dirtyOnDisk = false;
        } else {
          store.data = diskData;
          writeLocal(store.data);
          store.dirtyOnDisk = false;
        }
        return { ok: true, fileName: store.fileHandleName };
      } catch (err) {
        if (err && err.name === "AbortError") return { ok: false, reason: "cancelled" };
        return { ok: false, reason: "error", error: err };
      }
    }

    function exportFile() {
      const jsonText = JSON.stringify(store.data, null, 2) + "\n";
      const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    async function importFile(file) {
      if (!isAdminUser()) throw new Error("Read-only account");
      const text = await file.text();
      const parsed = JSON.parse(text);
      store.data = normalize(parsed);
      await save(store.data);
      return store.data;
    }

    async function reloadOriginal() {
      if (store.mode === "server") {
        return load();
      }
      const resp = await fetch(staticUrl, { cache: "no-store" });
      if (!resp.ok) throw new Error("Fetch failed");
      store.data = normalize(await resp.json());
      store.dirtyOnDisk = false;
      writeLocal(store.data);
      if (store.mode === "file-handle" && store.fileHandle) {
        await writeToFileHandle(store.fileHandle, store.data);
      }
      return store.data;
    }

    function renderBarHtml(escapeHtml) {
      if (!isAdminUser()) return "";
      const esc = escapeHtml || ((s) => String(s));
      const canFs = "showOpenFilePicker" in window;
      let dotClass = "json-db-dot";
      let statusText = "";
      let connectBtn = "";

      if (store.mode === "server") {
        dotClass += " is-synced";
        statusText = `<strong>Đang lưu trực tiếp vào <code>data/${esc(fileName)}</code></strong> &bull; Tự động giữ dữ liệu khi chạy lại hoặc deploy.`;
      } else if (store.mode === "file-handle") {
        dotClass += " is-synced";
        statusText = `<strong>Đang ghi trực tiếp vào file <code>${esc(store.fileHandleName)}</code></strong> &bull; Tự động lưu ra đĩa mỗi khi thêm / sửa / xóa.`;
        connectBtn = `<button type="button" class="json-db-btn is-connected" data-jdb-action="connect">Đổi file JSON</button>`;
      } else if (store.dirtyOnDisk) {
        statusText = `<strong>Có thay đổi chưa ghi vào <code>data/${esc(fileName)}</code>!</strong> Hãy chạy <code>start-app.bat</code>, nhấn <strong>Kết nối file JSON</strong>, hoặc <strong>Tải ${esc(fileName)}</strong> chép đè vào thư mục <code>data/</code> trước khi deploy.`;
        if (canFs) {
          connectBtn = `<button type="button" class="json-db-btn" data-jdb-action="connect" style="border-color:var(--color-warning); color:#d97706;">Kết nối &amp; ghi ngay ${esc(fileName)}</button>`;
        }
      } else {
        statusText = `<strong>Đọc từ <code>data/${esc(fileName)}</code></strong> &bull; Để thêm/sửa/xóa tự ghi thẳng vào source code, hãy chạy <code>start-app.bat</code> (<code>node server.js</code>) hoặc nhấn <strong>Kết nối file JSON</strong>.`;
        if (canFs) {
          connectBtn = `<button type="button" class="json-db-btn" data-jdb-action="connect">${
            store.needsPermission ? "Kết nối lại file JSON" : `Kết nối ${esc(fileName)}`
          }</button>`;
        }
      }

      return `
        <div class="json-db-bar" data-jdb-bar="${esc(name)}">
          <div class="json-db-status">
            <span class="${dotClass}" aria-hidden="true"></span>
            <div class="json-db-text">${statusText}</div>
          </div>
          <div class="json-db-actions">
            ${connectBtn}
            <button type="button" class="json-db-btn" data-jdb-action="import">Nhập JSON</button>
            <button type="button" class="json-db-btn" data-jdb-action="export">Tải ${esc(fileName)}</button>
            <button type="button" class="json-db-btn" data-jdb-action="reload" title="Đồng bộ lại từ data/${esc(fileName)} gốc">Tải lại gốc</button>
          </div>
        </div>
      `;
    }

    return {
      get state() {
        return store;
      },
      get data() {
        return store.data;
      },
      set data(v) {
        store.data = v;
      },
      load,
      save,
      connectFile,
      exportFile,
      importFile,
      reloadOriginal,
      renderBarHtml
    };
  }

  return { createStore };
})();
