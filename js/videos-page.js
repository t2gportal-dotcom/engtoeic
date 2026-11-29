/* videos.html — Video Speaking & Listening Library with JSON File Database */
(function () {
  "use strict";

  if (!window.BT_TOEIC_AUTH || !window.BT_TOEIC_AUTH.canAccessVideos()) {
    window.location.replace("index.html");
    return;
  }

  const APP = window.BT_TOEIC_APP;
  const LOCAL_STORAGE_KEY = "bt_toeic_video_db_v1";
  const IDB_NAME = "bt_toeic_video_fs_v1";
  const IDB_STORE = "handles";
  const IDB_KEY = "videos_json_handle";
  const JSON_URL = "data/videos.json";
  const API_URL = "/api/videos";

  const CATEGORY_COLORS = [
    "#4f46e5",
    "#10b981",
    "#f59e0b",
    "#0ea5e9",
    "#ec4899",
    "#8b5cf6",
    "#ef4444",
    "#14b8a6"
  ];

  const DEFAULT_CATEGORIES = [
    {
      id: "speaking",
      name: "Speaking",
      description: "Luyện nói, phản xạ và phát âm tiếng Anh",
      color: "#4f46e5"
    },
    {
      id: "listening",
      name: "Listening",
      description: "Luyện nghe chủ động, podcast và hội thoại",
      color: "#10b981"
    },
    {
      id: "shadowing",
      name: "Shadowing",
      description: "Nghe và nhại theo ngữ điệu người bản xứ",
      color: "#f59e0b"
    },
    {
      id: "daily-english",
      name: "Giao tiếp thực tế",
      description: "Tình huống giao tiếp công sở và đời sống hằng ngày",
      color: "#0ea5e9"
    }
  ];

  const state = {
    db: {
      version: 1,
      updatedAt: new Date().toISOString(),
      categories: DEFAULT_CATEGORIES.slice(),
      videos: []
    },
    storageMode: "loading", // "server" | "file-handle" | "local"
    fileHandle: null,
    fileHandleName: "",
    needsFilePermission: false,
    activeCategoryId: APP.getQueryParam("cat", "all"),
    activeVideoId: APP.getQueryParam("v", ""),
    searchQuery: "",
    statusFilter: "all", // "all" | "unwatched" | "watched"
    sortBy: "newest", // "newest" | "oldest" | "title"
    selectedCatColor: CATEGORY_COLORS[0],
    pendingDeleteAction: null
  };

  /* DOM References */
  const videoSidebarList = document.getElementById("videoSidebarList");
  const breadcrumbNav = document.getElementById("breadcrumbNav");
  const mainContentMount = document.getElementById("mainContentMount");
  const mainScrollArea = document.getElementById("mainScrollArea");
  const sidebarManageCatsBtn = document.getElementById("sidebarManageCatsBtn");
  const importJsonInput = document.getElementById("importJsonInput");

  /* Video Form Modal Refs */
  const videoFormModal = document.getElementById("videoFormModal");
  const videoModalEyebrow = document.getElementById("videoModalEyebrow");
  const videoModalTitle = document.getElementById("videoModalTitle");
  const videoModalCloseBtn = document.getElementById("videoModalCloseBtn");
  const videoModalCancelBtn = document.getElementById("videoModalCancelBtn");
  const videoModalSubmitBtn = document.getElementById("videoModalSubmitBtn");
  const videoForm = document.getElementById("videoForm");
  const videoFormId = document.getElementById("videoFormId");
  const videoEmbedInput = document.getElementById("videoEmbedInput");
  const videoEmbedHint = document.getElementById("videoEmbedHint");
  const videoEmbedPreview = document.getElementById("videoEmbedPreview");
  const fetchTitleBtn = document.getElementById("fetchTitleBtn");
  const videoTitleInput = document.getElementById("videoTitleInput");
  const videoCategorySelect = document.getElementById("videoCategorySelect");
  const videoLevelSelect = document.getElementById("videoLevelSelect");
  const videoNotesInput = document.getElementById("videoNotesInput");
  const quickAddCatToggleBtn = document.getElementById("quickAddCatToggleBtn");
  const quickAddCatBox = document.getElementById("quickAddCatBox");
  const quickCatNameInput = document.getElementById("quickCatNameInput");
  const quickCatSaveBtn = document.getElementById("quickCatSaveBtn");

  /* Category Modal Refs */
  const categoryModal = document.getElementById("categoryModal");
  const categoryModalCloseBtn = document.getElementById("categoryModalCloseBtn");
  const categoryModalDoneBtn = document.getElementById("categoryModalDoneBtn");
  const categoryForm = document.getElementById("categoryForm");
  const catFormId = document.getElementById("catFormId");
  const catFormTitle = document.getElementById("catFormTitle");
  const catNameInput = document.getElementById("catNameInput");
  const catDescInput = document.getElementById("catDescInput");
  const catColorSwatches = document.getElementById("catColorSwatches");
  const catResetBtn = document.getElementById("catResetBtn");
  const catSubmitBtn = document.getElementById("catSubmitBtn");
  const catManageList = document.getElementById("catManageList");

  /* Confirm Delete Modal Refs */
  const confirmDeleteModal = document.getElementById("confirmDeleteModal");
  const confirmDeleteTitle = document.getElementById("confirmDeleteTitle");
  const confirmDeleteMessage = document.getElementById("confirmDeleteMessage");
  const confirmDeleteCloseBtn = document.getElementById("confirmDeleteCloseBtn");
  const confirmDeleteCancelBtn = document.getElementById("confirmDeleteCancelBtn");
  const confirmDeleteOkBtn = document.getElementById("confirmDeleteOkBtn");

  APP.initSharedShell();

  /* ========================================================================
     YouTube Link & Embed Parser
     ======================================================================== */
  function parseStartSeconds(raw) {
    if (!raw) return 0;
    const s = String(raw).trim();
    if (/^\d+$/.test(s)) return parseInt(s, 10);
    let total = 0;
    const h = /(\d+)h/i.exec(s);
    const m = /(\d+)m/i.exec(s);
    const sec = /(\d+)s/i.exec(s);
    if (h) total += parseInt(h[1], 10) * 3600;
    if (m) total += parseInt(m[1], 10) * 60;
    if (sec) total += parseInt(sec[1], 10);
    return total;
  }

  function parseYoutubeInput(rawInput) {
    const text = String(rawInput || "").trim();
    if (!text) return null;

    // 1. Extract src="..." if user pasted full <iframe> HTML embed code
    let candidate = text;
    const iframeMatch = /src\s*=\s*["']([^"']+)["']/i.exec(text);
    if (iframeMatch) {
      candidate = iframeMatch[1].trim();
    }

    // 2. Raw 11-char video ID
    if (/^[A-Za-z0-9_-]{11}$/.test(candidate)) {
      return {
        youtubeId: candidate,
        startSeconds: 0,
        embedUrl: `https://www.youtube.com/embed/${candidate}`
      };
    }

    // 3. Parse URL
    let urlObj = null;
    try {
      const normalized = /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`;
      urlObj = new URL(normalized);
    } catch (_) {
      return null;
    }

    const host = urlObj.hostname.replace(/^www\./i, "").toLowerCase();
    const pathParts = urlObj.pathname.split("/").filter(Boolean);
    let videoId = "";

    if (host === "youtu.be") {
      videoId = pathParts[0] || "";
    } else if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      if (urlObj.searchParams.get("v")) {
        videoId = urlObj.searchParams.get("v");
      } else if (
        pathParts.length >= 2 &&
        ["embed", "shorts", "live", "v"].includes(pathParts[0].toLowerCase())
      ) {
        videoId = pathParts[1];
      }
    }

    if (!videoId || !/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
      return null;
    }

    const startSeconds = parseStartSeconds(
      urlObj.searchParams.get("start") || urlObj.searchParams.get("t")
    );
    const embedUrl =
      startSeconds > 0
        ? `https://www.youtube.com/embed/${videoId}?start=${startSeconds}`
        : `https://www.youtube.com/embed/${videoId}`;

    return {
      youtubeId: videoId,
      startSeconds,
      embedUrl
    };
  }

  function buildPlayerIframeSrc(video) {
    const parsed = parseYoutubeInput(video.embedUrl || video.youtubeId);
    const id = (parsed && parsed.youtubeId) || video.youtubeId;
    const start = (parsed && parsed.startSeconds) || 0;
    const params = new URLSearchParams({ rel: "0", modestbranding: "1" });
    if (start > 0) params.set("start", String(start));
    return `https://www.youtube.com/embed/${encodeURIComponent(id)}?${params.toString()}`;
  }

  function getThumbnailUrl(youtubeId) {
    return `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg`;
  }

  /* ========================================================================
     JSON Normalization & Helpers
     ======================================================================== */
  function createId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function slugifyCategory(name) {
    const base = String(name || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/gi, "d")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return base || createId("cat");
  }

  function normalizeDb(raw) {
    const obj = raw && typeof raw === "object" ? raw : {};
    const categories =
      Array.isArray(obj.categories) && obj.categories.length > 0
        ? obj.categories
            .filter((c) => c && c.name)
            .map((c, idx) => ({
              id: String(c.id || slugifyCategory(c.name)),
              name: String(c.name).trim(),
              description: String(c.description || "").trim(),
              color: c.color || CATEGORY_COLORS[idx % CATEGORY_COLORS.length]
            }))
        : DEFAULT_CATEGORIES.map((c) => ({ ...c }));

    const catIdSet = new Set(categories.map((c) => c.id));
    const fallbackCatId = categories[0].id;

    const videos = Array.isArray(obj.videos)
      ? obj.videos
          .map((v) => {
            if (!v || typeof v !== "object") return null;
            const parsed = parseYoutubeInput(v.embedUrl || v.youtubeId || v.url);
            if (!parsed) return null;
            return {
              id: String(v.id || createId("vid")),
              title: String(v.title || "Video chưa đặt tên").trim(),
              categoryId: catIdSet.has(v.categoryId) ? v.categoryId : fallbackCatId,
              level: String(v.level || "Mọi trình độ"),
              youtubeId: parsed.youtubeId,
              embedUrl: parsed.embedUrl,
              notes: String(v.notes || ""),
              watched: Boolean(v.watched),
              createdAt: v.createdAt || new Date().toISOString(),
              updatedAt: v.updatedAt || v.createdAt || new Date().toISOString()
            };
          })
          .filter(Boolean)
      : [];

    return {
      version: 1,
      updatedAt: obj.updatedAt || new Date().toISOString(),
      categories,
      videos
    };
  }

  function formatDate(iso) {
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return "";
      return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
    } catch (_) {
      return "";
    }
  }

  /* ========================================================================
     IndexedDB Helper (Store FileSystemFileHandle across page reloads)
     ======================================================================== */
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

  async function saveStoredFileHandle(handle) {
    try {
      const db = await openHandleDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).put(handle, IDB_KEY);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    } catch (_) {
      return false;
    }
  }

  async function loadStoredFileHandle() {
    try {
      const db = await openHandleDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readonly");
        const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (_) {
      return null;
    }
  }

  async function clearStoredFileHandle() {
    try {
      const db = await openHandleDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).delete(IDB_KEY);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch (_) {
      return false;
    }
  }

  /* ========================================================================
     3-Tier JSON File Database Persistence
     ======================================================================== */
  function readLocalCache() {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) return null;
      return normalizeDb(JSON.parse(raw));
    } catch (_) {
      return null;
    }
  }

  function writeLocalCache(db) {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(db));
    } catch (_) {
      /* ignore quota errors */
    }
  }

  async function readFromFileHandle(handle) {
    const file = await handle.getFile();
    const text = await file.text();
    if (!text.trim()) return normalizeDb({});
    return normalizeDb(JSON.parse(text));
  }

  async function writeToFileHandle(handle, db) {
    const writable = await handle.createWritable();
    await writable.write(JSON.stringify(db, null, 2) + "\n");
    await writable.close();
  }

  async function initDatabase() {
    // Tier 1: Try local JSON server API (/api/videos)
    if (window.location.protocol === "http:" || window.location.protocol === "https:") {
      try {
        const resp = await fetch(API_URL, { cache: "no-store" });
        if (resp.ok) {
          const ct = resp.headers.get("content-type") || "";
          if (ct.includes("application/json")) {
            const data = await resp.json();
            if (data && Array.isArray(data.categories) && Array.isArray(data.videos)) {
              state.db = normalizeDb(data);
              state.storageMode = "server";
              writeLocalCache(state.db);
              return;
            }
          }
        }
      } catch (_) {
        /* Not running server.js — continue to Tier 2 & 3 */
      }
    }

    // Tier 2: Check previously linked videos.json FileSystemFileHandle
    if ("showOpenFilePicker" in window) {
      const savedHandle = await loadStoredFileHandle();
      if (savedHandle) {
        try {
          const perm = await savedHandle.queryPermission({ mode: "readwrite" });
          state.fileHandle = savedHandle;
          state.fileHandleName = savedHandle.name || "videos.json";
          if (perm === "granted") {
            state.db = await readFromFileHandle(savedHandle);
            state.storageMode = "file-handle";
            state.needsFilePermission = false;
            writeLocalCache(state.db);
            return;
          } else {
            state.needsFilePermission = true;
          }
        } catch (_) {
          await clearStoredFileHandle();
        }
      }
    }

    // Tier 3: Static data/videos.json + localStorage cache
    let staticDb = null;
    try {
      const resp = await fetch(JSON_URL, { cache: "no-store" });
      if (resp.ok) {
        staticDb = normalizeDb(await resp.json());
      }
    } catch (_) {
      /* file:// protocol or offline */
    }

    const cachedDb = readLocalCache();
    if (cachedDb && staticDb) {
      const cachedTime = Date.parse(cachedDb.updatedAt) || 0;
      const staticTime = Date.parse(staticDb.updatedAt) || 0;
      state.db = cachedTime >= staticTime ? cachedDb : staticDb;
    } else if (cachedDb) {
      state.db = cachedDb;
    } else if (staticDb) {
      state.db = staticDb;
    } else {
      state.db = normalizeDb({});
    }

    state.storageMode = "local";
    writeLocalCache(state.db);
  }

  async function persistDatabase(silent) {
    state.db.updatedAt = new Date().toISOString();
    writeLocalCache(state.db);

    if (state.storageMode === "server") {
      try {
        const resp = await fetch(API_URL, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(state.db)
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        return true;
      } catch (err) {
        state.storageMode = "local";
        if (!silent) {
          APP.showToast("Mất kết nối server — đã lưu tạm vào trình duyệt.");
        }
        renderAll();
        return false;
      }
    }

    if (state.storageMode === "file-handle" && state.fileHandle) {
      try {
        let perm = await state.fileHandle.queryPermission({ mode: "readwrite" });
        if (perm !== "granted") {
          perm = await state.fileHandle.requestPermission({ mode: "readwrite" });
        }
        if (perm === "granted") {
          await writeToFileHandle(state.fileHandle, state.db);
          state.needsFilePermission = false;
          return true;
        }
      } catch (err) {
        state.storageMode = "local";
        state.needsFilePermission = true;
        if (!silent) {
          APP.showToast("Chưa ghi được ra file JSON — hãy kết nối lại file videos.json.");
        }
        renderAll();
        return false;
      }
    }

    return true;
  }

  async function connectJsonFile() {
    if (!("showOpenFilePicker" in window)) {
      APP.showToast("Trình duyệt chưa hỗ trợ ghi trực tiếp file. Hãy dùng nút Tải videos.json!");
      return;
    }
    try {
      // If we already have a handle waiting for permission, just re-request permission first
      if (state.fileHandle && state.needsFilePermission) {
        const perm = await state.fileHandle.requestPermission({ mode: "readwrite" });
        if (perm === "granted") {
          const diskDb = await readFromFileHandle(state.fileHandle);
          const localTime = Date.parse(state.db.updatedAt) || 0;
          const diskTime = Date.parse(diskDb.updatedAt) || 0;
          if (localTime > diskTime && state.db.videos.length > 0) {
            await writeToFileHandle(state.fileHandle, state.db);
          } else {
            state.db = diskDb;
            writeLocalCache(state.db);
          }
          state.storageMode = "file-handle";
          state.needsFilePermission = false;
          APP.showToast(`Đã kết nối lại file ${state.fileHandleName}!`);
          renderAll();
          return;
        }
      }

      const [handle] = await window.showOpenFilePicker({
        multiple: false,
        types: [
          {
            description: "JSON Database (videos.json)",
            accept: { "application/json": [".json"] }
          }
        ]
      });
      if (!handle) return;

      const perm = await handle.requestPermission({ mode: "readwrite" });
      if (perm !== "granted") {
        APP.showToast("Bạn cần cấp quyền ghi để tự động lưu vào file JSON.");
        return;
      }

      const fileDb = await readFromFileHandle(handle);
      state.fileHandle = handle;
      state.fileHandleName = handle.name || "videos.json";
      state.storageMode = "file-handle";
      state.needsFilePermission = false;
      await saveStoredFileHandle(handle);

      // If local has videos and selected JSON is empty, push local to disk; otherwise load from file
      if (fileDb.videos.length === 0 && state.db.videos.length > 0) {
        await writeToFileHandle(handle, state.db);
        APP.showToast(`Đã kết nối & lưu ${state.db.videos.length} video vào ${state.fileHandleName}!`);
      } else {
        state.db = fileDb;
        writeLocalCache(state.db);
        APP.showToast(`Đã kết nối trực tiếp với ${state.fileHandleName}!`);
      }

      syncUrlParams();
      renderAll();
    } catch (err) {
      if (err && err.name === "AbortError") return;
      APP.showToast("Không thể đọc file JSON đã chọn. Kiểm tra định dạng file nhé!");
    }
  }

  function exportJsonFile() {
    const jsonText = JSON.stringify(state.db, null, 2) + "\n";
    const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "videos.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    APP.showToast("Đã tải xuống file videos.json!");
  }

  async function reloadOriginalJson() {
    if (state.storageMode === "server") {
      await initDatabase();
      APP.showToast("Đã tải lại dữ liệu từ data/videos.json!");
      renderAll();
      return;
    }
    try {
      const resp = await fetch(JSON_URL, { cache: "no-store" });
      if (!resp.ok) throw new Error("Fetch failed");
      const fresh = normalizeDb(await resp.json());
      state.db = fresh;
      writeLocalCache(state.db);
      if (state.storageMode === "file-handle" && state.fileHandle) {
        await writeToFileHandle(state.fileHandle, state.db);
      }
      APP.showToast("Đã đồng bộ lại dữ liệu từ data/videos.json gốc!");
      renderAll();
    } catch (_) {
      APP.showToast("Không đọc được data/videos.json (nếu mở trực tiếp file://, hãy dùng Nhập JSON).");
    }
  }

  /* ========================================================================
     URL Sync & Filtering Helpers
     ======================================================================== */
  function syncUrlParams() {
    try {
      const url = new URL(window.location.href);
      if (state.activeCategoryId && state.activeCategoryId !== "all") {
        url.searchParams.set("cat", state.activeCategoryId);
      } else {
        url.searchParams.delete("cat");
      }
      if (state.activeVideoId) {
        url.searchParams.set("v", state.activeVideoId);
      } else {
        url.searchParams.delete("v");
      }
      window.history.replaceState({}, "", url.pathname + url.search);
    } catch (_) {
      /* ignore on restricted origins */
    }
  }

  function getCategoryById(id) {
    return state.db.categories.find((c) => c.id === id) || null;
  }

  function getFilteredVideos() {
    const q = state.searchQuery.trim().toLowerCase();
    let list = state.db.videos.filter((v) => {
      if (state.activeCategoryId !== "all" && v.categoryId !== state.activeCategoryId) {
        return false;
      }
      if (state.statusFilter === "watched" && !v.watched) return false;
      if (state.statusFilter === "unwatched" && v.watched) return false;
      if (q) {
        const cat = getCategoryById(v.categoryId);
        const hay = `${v.title} ${v.notes} ${v.level} ${v.youtubeId} ${cat ? cat.name : ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list = list.slice();
    if (state.sortBy === "newest") {
      list.sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
    } else if (state.sortBy === "oldest") {
      list.sort((a, b) => (Date.parse(a.createdAt) || 0) - (Date.parse(b.createdAt) || 0));
    } else if (state.sortBy === "title") {
      list.sort((a, b) => a.title.localeCompare(b.title, "vi"));
    }
    return list;
  }

  /* ========================================================================
     Rendering: Sidebar, Breadcrumb & Main Content
     ======================================================================== */
  function renderSidebar() {
    const totalCount = state.db.videos.length;
    const watchedCount = state.db.videos.filter((v) => v.watched).length;

    const catItems = state.db.categories
      .map((cat) => {
        const count = state.db.videos.filter((v) => v.categoryId === cat.id).length;
        const isActive = state.activeCategoryId === cat.id;
        return `
          <button type="button" class="learncourse-sidebar-item video-sidebar-item${isActive ? " is-active" : ""}" data-select-cat="${APP.escapeHtml(cat.id)}">
            <span class="video-sidebar-item-left">
              <span class="video-cat-dot" style="background-color: ${APP.escapeHtml(cat.color)};"></span>
              <span class="video-sidebar-name">${APP.escapeHtml(cat.name)}</span>
            </span>
            <span class="video-sidebar-count">${count}</span>
          </button>
        `;
      })
      .join("");

    videoSidebarList.innerHTML = `
      <button type="button" class="learncourse-sidebar-item video-sidebar-item${state.activeCategoryId === "all" ? " is-active" : ""}" data-select-cat="all">
        <span class="video-sidebar-item-left">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">
            <rect x="2" y="4" width="20" height="16" rx="2"></rect>
            <polygon points="10 9 15 12 10 15 10 9" fill="currentColor" stroke="none"></polygon>
          </svg>
          <span class="video-sidebar-name">Tất cả video</span>
        </span>
        <span class="video-sidebar-count">${totalCount}</span>
      </button>

      <div class="video-sidebar-section-label">Categories (${state.db.categories.length})</div>
      ${catItems}

      <div class="video-sidebar-section-label">Tiến độ xem</div>
      <div style="padding: 6px 14px 4px; font-size: 12px; color: var(--color-text-secondary);">
        <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
          <span>Đã hoàn thành</span>
          <strong>${watchedCount}/${totalCount}</strong>
        </div>
        <div class="progress-track" style="height: 7px;">
          <div class="progress-bar" style="width: ${totalCount > 0 ? Math.round((watchedCount / totalCount) * 100) : 0}%;"></div>
        </div>
      </div>
    `;
  }

  function renderBreadcrumb() {
    const activeCat =
      state.activeCategoryId === "all" ? null : getCategoryById(state.activeCategoryId);
    const activeVideo = state.activeVideoId
      ? state.db.videos.find((v) => v.id === state.activeVideoId)
      : null;

    let trail = `<a href="index.html" class="breadcrumb-link">BT TOEIC</a>
      <span class="breadcrumb-sep" aria-hidden="true">${APP.ICONS.caretRight}</span>`;

    if (activeCat || activeVideo) {
      trail += `<a href="videos.html" class="breadcrumb-link" id="breadcrumbAllVideos">Video Speaking &amp; Listening</a>`;
    } else {
      trail += `<span class="breadcrumb-current">Video Speaking &amp; Listening</span>`;
    }

    if (activeCat) {
      trail += `<span class="breadcrumb-sep" aria-hidden="true">${APP.ICONS.caretRight}</span>
        <span class="breadcrumb-current">${APP.escapeHtml(activeCat.name)}</span>`;
    }

    if (activeVideo) {
      trail += `<span class="breadcrumb-sep" aria-hidden="true">${APP.ICONS.caretRight}</span>
        <span class="breadcrumb-current">${APP.escapeHtml(activeVideo.title)}</span>`;
    }

    breadcrumbNav.innerHTML = trail;

    const allLink = document.getElementById("breadcrumbAllVideos");
    if (allLink) {
      allLink.addEventListener("click", (e) => {
        e.preventDefault();
        state.activeCategoryId = "all";
        state.activeVideoId = "";
        syncUrlParams();
        renderAll();
      });
    }
  }

  function renderJsonDbBar() {
    let statusHtml = "";
    let dotClass = "json-db-dot";
    let connectBtnHtml = "";

    if (state.storageMode === "server") {
      dotClass += " is-synced";
      statusHtml = `<strong>JSON Database: data/videos.json</strong> &bull; Tự động lưu trực tiếp trên máy (Node server).`;
    } else if (state.storageMode === "file-handle") {
      dotClass += " is-synced";
      statusHtml = `<strong>JSON Database: ${APP.escapeHtml(state.fileHandleName)}</strong> &bull; Tự động ghi trực tiếp vào file khi thêm / sửa / xóa.`;
      connectBtnHtml = `<button type="button" class="json-db-btn is-connected" id="connectJsonBtn">Đổi file JSON</button>`;
    } else {
      const canFs = "showOpenFilePicker" in window;
      statusHtml = state.needsFilePermission
        ? `<strong>Chờ cấp quyền ghi file ${APP.escapeHtml(state.fileHandleName)}</strong> &bull; Nhấn kết nối lại để tự động lưu vào source code.`
        : `<strong>Chưa ghi thẳng vào <code>data/videos.json</code>!</strong> Để giữ video khi chạy lại/deploy: hãy mở bằng <code>start-app.bat</code> (<code>node server.js</code>), hoặc nhấn <strong>Kết nối file videos.json</strong>, hoặc <strong>Tải videos.json</strong> chép vào thư mục <code>data/</code>.`;
      if (canFs) {
        connectBtnHtml = `<button type="button" class="json-db-btn" id="connectJsonBtn">${
          state.needsFilePermission ? "Kết nối lại file JSON" : "Kết nối file videos.json"
        }</button>`;
      }
    }

    return `
      <div class="json-db-bar">
        <div class="json-db-status">
          <span class="${dotClass}" aria-hidden="true"></span>
          <div class="json-db-text">${statusHtml}</div>
        </div>
        <div class="json-db-actions">
          ${connectBtnHtml}
          <button type="button" class="json-db-btn" id="importJsonBtn">Nhập JSON</button>
          <button type="button" class="json-db-btn" id="exportJsonBtn">Tải videos.json</button>
          <button type="button" class="json-db-btn" id="reloadJsonBtn" title="Nạp lại từ file data/videos.json gốc">Tải lại gốc</button>
        </div>
      </div>
    `;
  }

  function renderActivePlayer() {
    if (!state.activeVideoId) return "";
    const video = state.db.videos.find((v) => v.id === state.activeVideoId);
    if (!video) return "";

    const cat = getCategoryById(video.categoryId);
    const iframeSrc = buildPlayerIframeSrc(video);

    return `
      <section class="contentblock video-player-card" id="activeVideoStage">
        <div class="video-player-stage">
          <div class="video-player-ratio">
            <iframe
              src="${iframeSrc}"
              title="${APP.escapeHtml(video.title)}"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerpolicy="strict-origin-when-cross-origin"
              allowfullscreen
            ></iframe>
          </div>
        </div>
        <div class="video-player-meta">
          <div class="video-player-top-row">
            <div style="min-width: 0; flex: 1;">
              <div class="video-player-badges">
                ${
                  cat
                    ? `<span class="video-badge-cat"><span class="video-cat-dot" style="background-color:${APP.escapeHtml(cat.color)};"></span>${APP.escapeHtml(cat.name)}</span>`
                    : ""
                }
                <span class="video-badge-level">${APP.escapeHtml(video.level || "Mọi trình độ")}</span>
                ${
                  video.watched
                    ? `<span class="activity-status-pill">Đã hoàn thành</span>`
                    : ""
                }
              </div>
              <h2 class="video-player-title">${APP.escapeHtml(video.title)}</h2>
            </div>

            <div class="video-player-actions">
              <button type="button" class="btn ${video.watched ? "btn-success" : "btn-outline"} vf-sm-btn" data-toggle-watched="${APP.escapeHtml(video.id)}">
                ${video.watched ? "&#10003; Đã xem" : "Đánh dấu đã xem"}
              </button>
              <button type="button" class="btn btn-outline vf-sm-btn" data-edit-video="${APP.escapeHtml(video.id)}">Sửa</button>
              <button type="button" class="btn btn-outline vf-sm-btn" data-delete-video="${APP.escapeHtml(video.id)}" style="color: var(--color-danger);">Xóa</button>
              <a href="https://www.youtube.com/watch?v=${encodeURIComponent(video.youtubeId)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline vf-sm-btn">YouTube &nearr;</a>
              <button type="button" class="btn btn-outline vf-sm-btn" id="closePlayerBtn">Đóng</button>
            </div>
          </div>

          <div class="video-player-notes-box">
            <div class="video-player-notes-header">
              <label class="video-player-notes-label" for="playerInlineNotes">Ghi chú Speaking / Listening cho video này (lưu trực tiếp vào JSON)</label>
              <span class="video-player-notes-status" id="playerNotesStatus"></span>
            </div>
            <textarea class="video-inline-notes" id="playerInlineNotes" placeholder="Ghi lại từ vựng mới, câu shadowing hay hoặc điểm cần luyện phát âm...">${APP.escapeHtml(video.notes || "")}</textarea>
          </div>
        </div>
      </section>
    `;
  }

  function renderVideoCard(video) {
    const cat = getCategoryById(video.categoryId);
    const isPlaying = state.activeVideoId === video.id;
    const dateText = formatDate(video.createdAt);

    return `
      <article class="video-card${isPlaying ? " is-playing" : ""}">
        <button type="button" class="video-thumb-btn" data-play-video="${APP.escapeHtml(video.id)}" aria-label="Xem video ${APP.escapeHtml(video.title)}">
          <img class="video-thumb-img" src="${getThumbnailUrl(video.youtubeId)}" alt="${APP.escapeHtml(video.title)}" loading="lazy" />
          <div class="video-thumb-overlay">
            <span class="video-play-circle" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                <polygon points="8 5 19 12 8 19 8 5"></polygon>
              </svg>
            </span>
          </div>
          ${video.watched ? `<span class="video-watched-badge">&#10003; Đã xem</span>` : ""}
          ${isPlaying ? `<span class="video-playing-badge">Đang phát</span>` : ""}
        </button>

        <div class="video-card-body">
          <div class="video-card-badges">
            ${
              cat
                ? `<span class="video-badge-cat"><span class="video-cat-dot" style="background-color:${APP.escapeHtml(cat.color)};"></span>${APP.escapeHtml(cat.name)}</span>`
                : ""
            }
            <span class="video-badge-level">${APP.escapeHtml(video.level || "Mọi trình độ")}</span>
          </div>

          <h3 class="video-card-title" data-play-video="${APP.escapeHtml(video.id)}">${APP.escapeHtml(video.title)}</h3>

          ${
            video.notes && video.notes.trim()
              ? `<p class="video-card-notes">${APP.escapeHtml(video.notes.trim())}</p>`
              : ""
          }

          <div class="video-card-footer">
            <span class="video-card-date">${dateText ? `Thêm ${dateText}` : ""}</span>
            <div class="video-card-actions">
              <button type="button" class="video-icon-btn${video.watched ? " is-watched" : ""}" data-toggle-watched="${APP.escapeHtml(video.id)}" title="${video.watched ? "Bỏ đánh dấu đã xem" : "Đánh dấu đã xem"}">
                &#10003;
              </button>
              <button type="button" class="video-icon-btn" data-edit-video="${APP.escapeHtml(video.id)}" title="Sửa video">
                Sửa
              </button>
              <button type="button" class="video-icon-btn is-danger" data-delete-video="${APP.escapeHtml(video.id)}" title="Xóa video">
                Xóa
              </button>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function renderMainContent() {
    const activeCat =
      state.activeCategoryId === "all" ? null : getCategoryById(state.activeCategoryId);
    const filteredVideos = getFilteredVideos();
    const totalVideos = state.db.videos.length;

    const headingTitle = activeCat ? activeCat.name : "Video Speaking & Listening";
    const headingSubtitle = activeCat
      ? activeCat.description || `Danh sách video luyện tập thuộc danh mục ${activeCat.name}.`
      : "Lưu trữ và quản lý các video YouTube học Speaking & Listening theo từng Category trong file JSON.";

    const chipsHtml = [
      `<button type="button" class="video-cat-chip${state.activeCategoryId === "all" ? " is-active" : ""}" data-select-cat="all">Tất cả (${totalVideos})</button>`,
      ...state.db.categories.map((cat) => {
        const count = state.db.videos.filter((v) => v.categoryId === cat.id).length;
        const active = state.activeCategoryId === cat.id;
        return `
          <button type="button" class="video-cat-chip${active ? " is-active" : ""}" data-select-cat="${APP.escapeHtml(cat.id)}">
            <span class="video-cat-dot" style="background-color:${APP.escapeHtml(cat.color)};"></span>
            <span>${APP.escapeHtml(cat.name)} (${count})</span>
          </button>
        `;
      })
    ].join("");

    let gridSectionHtml = "";
    if (filteredVideos.length > 0) {
      gridSectionHtml = `<div class="video-grid">${filteredVideos.map(renderVideoCard).join("")}</div>`;
    } else if (totalVideos === 0) {
      gridSectionHtml = `
        <div class="contentblock empty-state">
          <h3>Chưa có video nào trong thư viện</h3>
          <p>Dán link YouTube embed (hoặc link xem YouTube / thẻ <code>&lt;iframe&gt;</code>) để bắt đầu xây dựng kho video học Speaking &amp; Listening của bạn.</p>
          <button type="button" class="btn btn-primary" id="emptyAddVideoBtn">+ Thêm Video đầu tiên</button>
        </div>
      `;
    } else {
      gridSectionHtml = `
        <div class="contentblock empty-state">
          <h3>Không có video phù hợp</h3>
          <p>Không tìm thấy video nào khớp với bộ lọc hiện tại.</p>
          <div style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap;">
            <button type="button" class="btn btn-outline" id="resetFiltersBtn">Xóa bộ lọc</button>
            <button type="button" class="btn btn-primary" id="emptyAddVideoBtn">+ Thêm Video vào mục này</button>
          </div>
        </div>
      `;
    }

    mainContentMount.innerHTML = `
      <div class="video-hero-header">
        <div>
          <h1 class="learncourse-heading-xl">${APP.escapeHtml(headingTitle)}</h1>
          <p class="video-hero-subtitle">${APP.escapeHtml(headingSubtitle)}</p>
        </div>
        <div class="video-hero-actions">
          <button type="button" class="btn btn-outline" id="openManageCatsBtn">Quản lý Category</button>
          <button type="button" class="btn btn-primary" id="openAddVideoBtn">+ Thêm Video</button>
        </div>
      </div>

      ${renderJsonDbBar()}

      ${renderActivePlayer()}

      <div class="video-filter-toolbar">
        <div class="video-search-row">
          <div class="search-input-wrap">
            <input type="text" class="form-control" id="videoSearchInput" placeholder="Tìm tiêu đề video, ghi chú, từ khóa..." value="${APP.escapeHtml(state.searchQuery)}" />
            <span class="search-input-icon" aria-hidden="true">${APP.ICONS.search}</span>
          </div>
          <select class="form-control video-filter-select" id="videoStatusFilter" aria-label="Lọc theo trạng thái">
            <option value="all"${state.statusFilter === "all" ? " selected" : ""}>Tất cả trạng thái</option>
            <option value="unwatched"${state.statusFilter === "unwatched" ? " selected" : ""}>Chưa xem</option>
            <option value="watched"${state.statusFilter === "watched" ? " selected" : ""}>Đã xem</option>
          </select>
          <select class="form-control video-filter-select" id="videoSortSelect" aria-label="Sắp xếp video">
            <option value="newest"${state.sortBy === "newest" ? " selected" : ""}>Mới thêm gần đây</option>
            <option value="oldest"${state.sortBy === "oldest" ? " selected" : ""}>Cũ nhất trước</option>
            <option value="title"${state.sortBy === "title" ? " selected" : ""}>Tiêu đề A &rarr; Z</option>
          </select>
        </div>
        <div class="video-cat-chips">${chipsHtml}</div>
      </div>

      ${gridSectionHtml}
    `;

    bindMainContentEvents();
  }

  function renderAll() {
    // Ensure activeCategoryId still exists
    if (state.activeCategoryId !== "all" && !getCategoryById(state.activeCategoryId)) {
      state.activeCategoryId = "all";
    }
    // Ensure activeVideoId still exists
    if (state.activeVideoId && !state.db.videos.some((v) => v.id === state.activeVideoId)) {
      state.activeVideoId = "";
    }
    renderSidebar();
    renderBreadcrumb();
    renderMainContent();
  }

  /* ========================================================================
     Bind Main Area & Player Events
     ======================================================================== */
  let notesSaveTimer = null;

  function bindMainContentEvents() {
    const openAddVideoBtn = document.getElementById("openAddVideoBtn");
    const emptyAddVideoBtn = document.getElementById("emptyAddVideoBtn");
    const openManageCatsBtn = document.getElementById("openManageCatsBtn");
    const resetFiltersBtn = document.getElementById("resetFiltersBtn");
    const connectJsonBtn = document.getElementById("connectJsonBtn");
    const importJsonBtn = document.getElementById("importJsonBtn");
    const exportJsonBtn = document.getElementById("exportJsonBtn");
    const reloadJsonBtn = document.getElementById("reloadJsonBtn");
    const closePlayerBtn = document.getElementById("closePlayerBtn");
    const videoSearchInput = document.getElementById("videoSearchInput");
    const videoStatusFilter = document.getElementById("videoStatusFilter");
    const videoSortSelect = document.getElementById("videoSortSelect");
    const playerInlineNotes = document.getElementById("playerInlineNotes");
    const playerNotesStatus = document.getElementById("playerNotesStatus");

    if (openAddVideoBtn) openAddVideoBtn.addEventListener("click", () => openVideoModal(null));
    if (emptyAddVideoBtn) emptyAddVideoBtn.addEventListener("click", () => openVideoModal(null));
    if (openManageCatsBtn) openManageCatsBtn.addEventListener("click", openCategoryModal);
    if (resetFiltersBtn) {
      resetFiltersBtn.addEventListener("click", () => {
        state.searchQuery = "";
        state.statusFilter = "all";
        state.activeCategoryId = "all";
        syncUrlParams();
        renderAll();
      });
    }

    if (connectJsonBtn) connectJsonBtn.addEventListener("click", connectJsonFile);
    if (importJsonBtn) importJsonBtn.addEventListener("click", () => importJsonInput.click());
    if (exportJsonBtn) exportJsonBtn.addEventListener("click", exportJsonFile);
    if (reloadJsonBtn) reloadJsonBtn.addEventListener("click", reloadOriginalJson);

    if (closePlayerBtn) {
      closePlayerBtn.addEventListener("click", () => {
        state.activeVideoId = "";
        syncUrlParams();
        renderAll();
      });
    }

    if (videoSearchInput) {
      videoSearchInput.addEventListener("input", (e) => {
        state.searchQuery = e.target.value;
        const pos = e.target.selectionStart;
        renderMainContent();
        const refreshed = document.getElementById("videoSearchInput");
        if (refreshed) {
          refreshed.focus();
          if (typeof pos === "number") refreshed.setSelectionRange(pos, pos);
        }
      });
    }

    if (videoStatusFilter) {
      videoStatusFilter.addEventListener("change", (e) => {
        state.statusFilter = e.target.value;
        renderMainContent();
      });
    }

    if (videoSortSelect) {
      videoSortSelect.addEventListener("change", (e) => {
        state.sortBy = e.target.value;
        renderMainContent();
      });
    }

    if (playerInlineNotes && state.activeVideoId) {
      playerInlineNotes.addEventListener("input", (e) => {
        const vid = state.db.videos.find((v) => v.id === state.activeVideoId);
        if (!vid) return;
        vid.notes = e.target.value;
        vid.updatedAt = new Date().toISOString();
        if (playerNotesStatus) playerNotesStatus.textContent = "Đang lưu...";
        clearTimeout(notesSaveTimer);
        notesSaveTimer = setTimeout(async () => {
          await persistDatabase(true);
          if (playerNotesStatus) playerNotesStatus.textContent = "Đã lưu vào JSON";
        }, 450);
      });
    }
  }

  /* Delegated clicks for sidebar & video cards */
  videoSidebarList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-select-cat]");
    if (!btn) return;
    state.activeCategoryId = btn.dataset.selectCat;
    syncUrlParams();
    renderAll();
    const wrapper = document.getElementById("learnCourseWrapper");
    if (wrapper) wrapper.classList.remove("is-mobile-open");
  });

  mainContentMount.addEventListener("click", async (e) => {
    const catChip = e.target.closest("[data-select-cat]");
    if (catChip) {
      state.activeCategoryId = catChip.dataset.selectCat;
      syncUrlParams();
      renderAll();
      return;
    }

    const playBtn = e.target.closest("[data-play-video]");
    if (playBtn) {
      state.activeVideoId = playBtn.dataset.playVideo;
      syncUrlParams();
      renderAll();
      if (mainScrollArea) mainScrollArea.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const watchedBtn = e.target.closest("[data-toggle-watched]");
    if (watchedBtn) {
      const id = watchedBtn.dataset.toggleWatched;
      const vid = state.db.videos.find((v) => v.id === id);
      if (!vid) return;
      vid.watched = !vid.watched;
      vid.updatedAt = new Date().toISOString();
      await persistDatabase();
      APP.showToast(vid.watched ? `Đã đánh dấu xem xong: ${vid.title}` : `Đã chuyển về chưa xem`);
      renderAll();
      return;
    }

    const editBtn = e.target.closest("[data-edit-video]");
    if (editBtn) {
      const vid = state.db.videos.find((v) => v.id === editBtn.dataset.editVideo);
      if (vid) openVideoModal(vid);
      return;
    }

    const deleteBtn = e.target.closest("[data-delete-video]");
    if (deleteBtn) {
      const vid = state.db.videos.find((v) => v.id === deleteBtn.dataset.deleteVideo);
      if (!vid) return;
      openConfirmDelete(
        "Xóa video này?",
        `Video "${vid.title}" sẽ bị xóa khỏi file JSON database. Bạn có chắc chắn không?`,
        async () => {
          state.db.videos = state.db.videos.filter((v) => v.id !== vid.id);
          if (state.activeVideoId === vid.id) state.activeVideoId = "";
          await persistDatabase();
          syncUrlParams();
          APP.showToast(`Đã xóa video "${vid.title}"`);
          renderAll();
        }
      );
    }
  });

  /* ========================================================================
     Add / Edit Video Modal
     ======================================================================== */
  function populateCategorySelect(selectedId) {
    videoCategorySelect.innerHTML = state.db.categories
      .map(
        (c) =>
          `<option value="${APP.escapeHtml(c.id)}"${c.id === selectedId ? " selected" : ""}>${APP.escapeHtml(c.name)}</option>`
      )
      .join("");
  }

  function updateEmbedPreview() {
    const raw = videoEmbedInput.value.trim();
    if (!raw) {
      videoEmbedHint.className = "vf-hint";
      videoEmbedHint.textContent =
        "Hỗ trợ link embed, link watch, youtu.be, shorts hoặc nguyên thẻ iframe.";
      videoEmbedPreview.hidden = true;
      videoEmbedPreview.innerHTML = "";
      fetchTitleBtn.hidden = true;
      return null;
    }

    const parsed = parseYoutubeInput(raw);
    if (!parsed) {
      videoEmbedHint.className = "vf-hint is-err";
      videoEmbedHint.textContent =
        "Không nhận diện được link YouTube hợp lệ. Hãy kiểm tra lại link hoặc mã <iframe>.";
      videoEmbedPreview.hidden = true;
      videoEmbedPreview.innerHTML = "";
      fetchTitleBtn.hidden = true;
      return null;
    }

    videoEmbedHint.className = "vf-hint is-ok";
    videoEmbedHint.textContent = `Hợp lệ • YouTube ID: ${parsed.youtubeId}`;
    fetchTitleBtn.hidden = false;

    const previewSrc = buildPlayerIframeSrc(parsed);
    const currentIframe = videoEmbedPreview.querySelector("iframe");
    if (!currentIframe || currentIframe.dataset.ytId !== parsed.youtubeId) {
      videoEmbedPreview.innerHTML = `
        <div class="vf-preview-ratio">
          <iframe data-yt-id="${APP.escapeHtml(parsed.youtubeId)}" src="${previewSrc}" title="Xem trước video YouTube" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
        </div>
      `;
    }
    videoEmbedPreview.hidden = false;
    return parsed;
  }

  function openVideoModal(video) {
    const isEdit = Boolean(video);
    videoFormId.value = isEdit ? video.id : "";
    videoModalEyebrow.textContent = isEdit ? "Chỉnh sửa Video" : "Thêm mới vào JSON";
    videoModalTitle.textContent = isEdit ? "Cập nhật Video YouTube" : "Thêm Video YouTube";
    videoModalSubmitBtn.textContent = isEdit ? "Cập nhật JSON" : "Lưu vào JSON";

    const defaultCat =
      isEdit
        ? video.categoryId
        : state.activeCategoryId !== "all"
          ? state.activeCategoryId
          : state.db.categories[0]
            ? state.db.categories[0].id
            : "";

    populateCategorySelect(defaultCat);
    videoEmbedInput.value = isEdit ? video.embedUrl : "";
    videoTitleInput.value = isEdit ? video.title : "";
    videoLevelSelect.value = isEdit ? video.level || "Mọi trình độ" : "Mọi trình độ";
    videoNotesInput.value = isEdit ? video.notes || "" : "";
    quickAddCatBox.hidden = true;
    quickCatNameInput.value = "";

    updateEmbedPreview();
    videoFormModal.hidden = false;
    videoEmbedInput.focus();
  }

  function closeVideoModal() {
    videoFormModal.hidden = true;
    videoEmbedPreview.innerHTML = "";
    videoEmbedPreview.hidden = true;
  }

  videoEmbedInput.addEventListener("input", updateEmbedPreview);

  fetchTitleBtn.addEventListener("click", async () => {
    const parsed = parseYoutubeInput(videoEmbedInput.value);
    if (!parsed) return;
    fetchTitleBtn.disabled = true;
    fetchTitleBtn.textContent = "Đang lấy...";
    try {
      const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${parsed.youtubeId}`
      )}&format=json`;
      const resp = await fetch(oembedUrl);
      if (!resp.ok) throw new Error("oEmbed failed");
      const data = await resp.json();
      if (data && data.title) {
        videoTitleInput.value = data.title;
        APP.showToast("Đã lấy tiêu đề video từ YouTube!");
      } else {
        APP.showToast("Không lấy được tiêu đề, bạn hãy tự nhập nhé.");
      }
    } catch (_) {
      APP.showToast("Không lấy được tiêu đề tự động — bạn hãy tự nhập tiêu đề nhé.");
    } finally {
      fetchTitleBtn.disabled = false;
      fetchTitleBtn.textContent = "Lấy tiêu đề tự động";
    }
  });

  quickAddCatToggleBtn.addEventListener("click", () => {
    quickAddCatBox.hidden = !quickAddCatBox.hidden;
    if (!quickAddCatBox.hidden) quickCatNameInput.focus();
  });

  quickCatSaveBtn.addEventListener("click", async () => {
    const name = quickCatNameInput.value.trim();
    if (!name) {
      APP.showToast("Vui lòng nhập tên Category.");
      quickCatNameInput.focus();
      return;
    }
    const existing = state.db.categories.find(
      (c) => c.name.toLowerCase() === name.toLowerCase()
    );
    if (existing) {
      populateCategorySelect(existing.id);
      quickAddCatBox.hidden = true;
      APP.showToast(`Đã chọn Category "${existing.name}".`);
      return;
    }
    let id = slugifyCategory(name);
    if (state.db.categories.some((c) => c.id === id)) {
      id = `${id}-${Date.now().toString(36).slice(-4)}`;
    }
    const color = CATEGORY_COLORS[state.db.categories.length % CATEGORY_COLORS.length];
    state.db.categories.push({ id, name, description: "", color });
    await persistDatabase();
    populateCategorySelect(id);
    quickCatNameInput.value = "";
    quickAddCatBox.hidden = true;
    renderSidebar();
    APP.showToast(`Đã tạo Category "${name}"!`);
  });

  videoForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const parsed = parseYoutubeInput(videoEmbedInput.value);
    if (!parsed) {
      updateEmbedPreview();
      videoEmbedInput.focus();
      return;
    }

    const title = videoTitleInput.value.trim();
    if (!title) {
      videoTitleInput.focus();
      return;
    }

    const categoryId = videoCategorySelect.value;
    const level = videoLevelSelect.value || "Mọi trình độ";
    const notes = videoNotesInput.value.trim();
    const editId = videoFormId.value.trim();
    const now = new Date().toISOString();

    if (editId) {
      const target = state.db.videos.find((v) => v.id === editId);
      if (target) {
        target.title = title;
        target.categoryId = categoryId;
        target.level = level;
        target.youtubeId = parsed.youtubeId;
        target.embedUrl = parsed.embedUrl;
        target.notes = notes;
        target.updatedAt = now;
      }
      await persistDatabase();
      closeVideoModal();
      APP.showToast(`Đã cập nhật video "${title}"!`);
    } else {
      const newVideo = {
        id: createId("vid"),
        title,
        categoryId,
        level,
        youtubeId: parsed.youtubeId,
        embedUrl: parsed.embedUrl,
        notes,
        watched: false,
        createdAt: now,
        updatedAt: now
      };
      state.db.videos.unshift(newVideo);
      state.activeVideoId = newVideo.id;
      await persistDatabase();
      syncUrlParams();
      closeVideoModal();
      APP.showToast(`Đã lưu video "${title}" vào JSON!`);
    }

    renderAll();
  });

  videoModalCloseBtn.addEventListener("click", closeVideoModal);
  videoModalCancelBtn.addEventListener("click", closeVideoModal);
  videoFormModal.addEventListener("click", (e) => {
    if (e.target === videoFormModal) closeVideoModal();
  });

  /* ========================================================================
     Manage Categories Modal (CRUD)
     ======================================================================== */
  function renderColorSwatches() {
    catColorSwatches.innerHTML = CATEGORY_COLORS.map(
      (hex) => `
        <button type="button" class="cat-swatch-btn${state.selectedCatColor === hex ? " is-selected" : ""}" style="background-color:${hex};" data-swatch="${hex}" aria-label="Chọn màu ${hex}"></button>
      `
    ).join("");
  }

  function resetCategoryForm() {
    catFormId.value = "";
    catFormTitle.textContent = "Thêm Category mới";
    catNameInput.value = "";
    catDescInput.value = "";
    state.selectedCatColor = CATEGORY_COLORS[state.db.categories.length % CATEGORY_COLORS.length];
    catSubmitBtn.textContent = "+ Thêm Category";
    catResetBtn.hidden = true;
    renderColorSwatches();
  }

  function renderCategoryManageList() {
    catManageList.innerHTML = state.db.categories
      .map((cat) => {
        const count = state.db.videos.filter((v) => v.categoryId === cat.id).length;
        const canDelete = state.db.categories.length > 1;
        return `
          <div class="cat-manage-row">
            <div class="cat-manage-info">
              <span class="video-cat-dot" style="background-color:${APP.escapeHtml(cat.color)};"></span>
              <div style="min-width:0; flex:1;">
                <div class="cat-manage-name">${APP.escapeHtml(cat.name)} <span style="font-weight:500; color:var(--color-text-muted); font-size:12px;">(${count} video)</span></div>
                ${cat.description ? `<div class="cat-manage-desc">${APP.escapeHtml(cat.description)}</div>` : ""}
              </div>
            </div>
            <div class="cat-manage-actions">
              <button type="button" class="video-icon-btn" data-edit-cat="${APP.escapeHtml(cat.id)}">Sửa</button>
              <button type="button" class="video-icon-btn is-danger" data-delete-cat="${APP.escapeHtml(cat.id)}"${!canDelete ? ' disabled style="opacity:0.4; cursor:not-allowed;" title="Cần giữ ít nhất 1 Category"' : ""}>Xóa</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function openCategoryModal() {
    resetCategoryForm();
    renderCategoryManageList();
    categoryModal.hidden = false;
    catNameInput.focus();
  }

  function closeCategoryModal() {
    categoryModal.hidden = true;
  }

  catColorSwatches.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-swatch]");
    if (!btn) return;
    state.selectedCatColor = btn.dataset.swatch;
    renderColorSwatches();
  });

  catResetBtn.addEventListener("click", resetCategoryForm);

  categoryForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = catNameInput.value.trim();
    const description = catDescInput.value.trim();
    if (!name) return;

    const editId = catFormId.value.trim();
    if (editId) {
      const cat = state.db.categories.find((c) => c.id === editId);
      if (cat) {
        cat.name = name;
        cat.description = description;
        cat.color = state.selectedCatColor;
      }
      await persistDatabase();
      APP.showToast(`Đã cập nhật Category "${name}"!`);
    } else {
      if (state.db.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
        APP.showToast("Tên Category này đã tồn tại!");
        return;
      }
      let id = slugifyCategory(name);
      if (state.db.categories.some((c) => c.id === id)) {
        id = `${id}-${Date.now().toString(36).slice(-4)}`;
      }
      state.db.categories.push({
        id,
        name,
        description,
        color: state.selectedCatColor
      });
      await persistDatabase();
      APP.showToast(`Đã thêm Category "${name}"!`);
    }

    resetCategoryForm();
    renderCategoryManageList();
    renderAll();
  });

  catManageList.addEventListener("click", (e) => {
    const editBtn = e.target.closest("[data-edit-cat]");
    if (editBtn) {
      const cat = state.db.categories.find((c) => c.id === editBtn.dataset.editCat);
      if (!cat) return;
      catFormId.value = cat.id;
      catFormTitle.textContent = `Đang sửa Category: ${cat.name}`;
      catNameInput.value = cat.name;
      catDescInput.value = cat.description || "";
      state.selectedCatColor = cat.color || CATEGORY_COLORS[0];
      catSubmitBtn.textContent = "Lưu thay đổi";
      catResetBtn.hidden = false;
      renderColorSwatches();
      catNameInput.focus();
      return;
    }

    const delBtn = e.target.closest("[data-delete-cat]");
    if (delBtn && !delBtn.disabled) {
      const cat = state.db.categories.find((c) => c.id === delBtn.dataset.deleteCat);
      if (!cat || state.db.categories.length <= 1) return;
      const affected = state.db.videos.filter((v) => v.categoryId === cat.id).length;
      const fallback = state.db.categories.find((c) => c.id !== cat.id);
      const msg =
        affected > 0
          ? `Category "${cat.name}" hiện có ${affected} video. Khi xóa, các video này sẽ tự động chuyển sang "${fallback.name}". Tiếp tục?`
          : `Bạn có chắc muốn xóa Category "${cat.name}"?`;

      openConfirmDelete("Xóa Category?", msg, async () => {
        if (affected > 0 && fallback) {
          state.db.videos.forEach((v) => {
            if (v.categoryId === cat.id) v.categoryId = fallback.id;
          });
        }
        state.db.categories = state.db.categories.filter((c) => c.id !== cat.id);
        if (state.activeCategoryId === cat.id) state.activeCategoryId = "all";
        await persistDatabase();
        resetCategoryForm();
        renderCategoryManageList();
        renderAll();
        APP.showToast(`Đã xóa Category "${cat.name}"`);
      });
    }
  });

  sidebarManageCatsBtn.addEventListener("click", openCategoryModal);
  categoryModalCloseBtn.addEventListener("click", closeCategoryModal);
  categoryModalDoneBtn.addEventListener("click", closeCategoryModal);
  categoryModal.addEventListener("click", (e) => {
    if (e.target === categoryModal) closeCategoryModal();
  });

  /* ========================================================================
     Confirm Delete Modal
     ======================================================================== */
  function openConfirmDelete(title, message, onConfirm) {
    confirmDeleteTitle.textContent = title;
    confirmDeleteMessage.textContent = message;
    state.pendingDeleteAction = onConfirm;
    confirmDeleteModal.hidden = false;
  }

  function closeConfirmDelete() {
    confirmDeleteModal.hidden = true;
    state.pendingDeleteAction = null;
  }

  confirmDeleteOkBtn.addEventListener("click", async () => {
    const fn = state.pendingDeleteAction;
    closeConfirmDelete();
    if (typeof fn === "function") await fn();
  });

  confirmDeleteCloseBtn.addEventListener("click", closeConfirmDelete);
  confirmDeleteCancelBtn.addEventListener("click", closeConfirmDelete);
  confirmDeleteModal.addEventListener("click", (e) => {
    if (e.target === confirmDeleteModal) closeConfirmDelete();
  });

  /* ========================================================================
     Import JSON File Handler
     ======================================================================== */
  importJsonInput.addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    importJsonInput.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || (!Array.isArray(parsed.videos) && !Array.isArray(parsed.categories))) {
        throw new Error("Invalid schema");
      }
      state.db = normalizeDb(parsed);
      await persistDatabase();
      state.activeCategoryId = "all";
      state.activeVideoId = "";
      syncUrlParams();
      renderAll();
      APP.showToast(`Đã nhập ${state.db.videos.length} video từ ${file.name}!`);
    } catch (_) {
      APP.showToast("File JSON không hợp lệ. Vui lòng chọn đúng file videos.json.");
    }
  });

  /* Escape key closes open modals */
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!confirmDeleteModal.hidden) closeConfirmDelete();
    else if (!videoFormModal.hidden) closeVideoModal();
    else if (!categoryModal.hidden) closeCategoryModal();
  });

  /* ========================================================================
     Bootstrap
     ======================================================================== */
  (async function start() {
    await initDatabase();
    renderAll();
  })();
})();
