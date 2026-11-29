/* phrasebook.html — Dev Remote Survival Phrasebook backed by data/phrasebook.json */
(function () {
  "use strict";

  const APP = window.BT_TOEIC_APP;
  const JSON_DB = window.BT_TOEIC_JSON_DB;
  const IS_ADMIN = Boolean(window.BT_TOEIC_AUTH && window.BT_TOEIC_AUTH.isAdmin && window.BT_TOEIC_AUTH.isAdmin());
  const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition || null;

  const MIC_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>`;
  const STOP_ICON = `<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2.5"></rect></svg>`;
  const LOOP_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>`;
  const PAUSE_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect></svg>`;

  const DEFAULT_CATEGORIES = [
    { id: "meeting-survival", name: "Cứu nguy trong cuộc họp", description: "Xin nhắc lại, mạng lag, câu giờ suy nghĩ", color: "#ef4444" },
    { id: "standup-status", name: "Daily Standup & Báo tiến độ", description: "Báo cáo hôm qua/hôm nay, báo blocker", color: "#4f46e5" },
    { id: "task-clarify", name: "Hỏi làm rõ Task & Yêu cầu", description: "Hỏi lại BA/PM khi ticket chưa rõ", color: "#0ea5e9" },
    { id: "bug-incident", name: "Báo Bug, Debug & Production", description: "Trao đổi với QA/DevOps về lỗi và hotfix", color: "#f59e0b" },
    { id: "code-review-pr", name: "Code Review & Pull Request", description: "Xin review PR, góp ý code lịch sự", color: "#10b981" },
    { id: "slack-email", name: "Slack / Teams & Email Remote", description: "Báo trễ deadline khéo, OOO, xin quyền AWS", color: "#8b5cf6" }
  ];

  function normalizeDb(raw) {
    const obj = raw && typeof raw === "object" ? raw : {};
    const categories =
      Array.isArray(obj.categories) && obj.categories.length > 0
        ? obj.categories
        : DEFAULT_CATEGORIES.map((c) => ({ ...c }));
    const catSet = new Set(categories.map((c) => c.id));
    const fallbackCat = categories[0].id;
    const phrases = Array.isArray(obj.phrases)
      ? obj.phrases
          .filter((p) => p && p.english)
          .map((p) => ({
            id: String(p.id || `pb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`),
            categoryId: catSet.has(p.categoryId) ? p.categoryId : fallbackCat,
            situation: String(p.situation || "").trim(),
            english: String(p.english || "").trim(),
            vietnamese: String(p.vietnamese || "").trim(),
            avoid: String(p.avoid || "").trim(),
            favorite: Boolean(p.favorite)
          }))
      : [];
    return {
      version: 1,
      updatedAt: obj.updatedAt || new Date().toISOString(),
      categories,
      phrases
    };
  }

  const store = JSON_DB.createStore({
    name: "phrasebook",
    localKey: "bt_toeic_db_phrasebook_v1",
    normalize: normalizeDb
  });

  const state = {
    activeCategoryId: "all", // "all" | "favorites" | categoryId
    searchQuery: "",
    page: "1" // "1", "2", ... or "all"
  };
  const PAGE_SIZE = 25;

  /* Audio Loop & Pronunciation Check state */
  let loopingId = null;
  let loopSession = 0;
  let loopTimer = null;
  let recordingId = null;
  let activeRec = null;
  let recTimer = null;
  const pronunMap = new Map();

  /* DOM Refs */
  const sidebarMenuList = document.getElementById("sidebarMenuList");
  const breadcrumbNav = document.getElementById("breadcrumbNav");
  const mainContentMount = document.getElementById("mainContentMount");
  const phraseFormModal = document.getElementById("phraseFormModal");
  const phraseModalTitle = document.getElementById("phraseModalTitle");
  const phraseModalSubmitBtn = document.getElementById("phraseModalSubmitBtn");
  const phraseModalCloseBtn = document.getElementById("phraseModalCloseBtn");
  const phraseModalCancelBtn = document.getElementById("phraseModalCancelBtn");
  const phraseForm = document.getElementById("phraseForm");
  const pbFormId = document.getElementById("pbFormId");
  const pbCategorySelect = document.getElementById("pbCategorySelect");
  const pbSituationInput = document.getElementById("pbSituationInput");
  const pbEnglishInput = document.getElementById("pbEnglishInput");
  const pbVietnameseInput = document.getElementById("pbVietnameseInput");
  const pbAvoidInput = document.getElementById("pbAvoidInput");
  const pbImportJsonInput = document.getElementById("pbImportJsonInput");

  APP.initSharedShell();

  function formatPhraseHtml(text) {
    return APP.escapeHtml(text).replace(/\[([^\]]+)\]/g, `<span class="pb-slot">[$1]</span>`);
  }

  function cleanForSpeech(text) {
    return String(text || "").replace(/[\[\]]/g, "").trim();
  }

  function normTokens(s) {
    return cleanForSpeech(s)
      .toLowerCase()
      .replace(/[^a-z0-9'\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .split(" ")
      .filter(Boolean);
  }

  function evaluateSentence(expectedRaw, transcript) {
    const cleanExpected = cleanForSpeech(expectedRaw);
    const expWords = cleanExpected.split(/\s+/).filter(Boolean);
    const spokenSet = new Set(normTokens(transcript));
    let matchedCount = 0;
    const tokens = expWords.map((w) => {
      const nw = w.toLowerCase().replace(/[^a-z0-9']/g, "");
      const ok = !nw || spokenSet.has(nw);
      if (ok && nw) matchedCount++;
      return { text: w, matched: ok };
    });
    const expAlphaCount = expWords.filter((w) => w.toLowerCase().replace(/[^a-z0-9']/g, "")).length || 1;
    const score = Math.round(Math.min(100, (matchedCount / expAlphaCount) * 100));
    const level = score >= 82 ? "high" : score >= 60 ? "mid" : "low";
    const verdict = score >= 82 ? "Rất tự nhiên & rõ ràng!" : score >= 60 ? "Khá tốt — đọc thêm 1 lần nữa!" : "Thử đọc chậm và rõ từng cụm nhé!";
    return { score, level, verdict, transcript, tokens };
  }

  /* Loop & Mic Control */
  function stopLoop(cancelSpeech) {
    loopSession++;
    if (loopTimer) {
      clearTimeout(loopTimer);
      loopTimer = null;
    }
    loopingId = null;
    if (cancelSpeech && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    mainContentMount.querySelectorAll(".audio-loop-btn").forEach((b) => {
      b.classList.remove("is-looping");
      b.innerHTML = `${LOOP_ICON}<span>Lặp</span>`;
    });
  }

  function startLoop(id, text) {
    if (!("speechSynthesis" in window)) return;
    stopPronun(false);
    stopLoop(true);
    loopingId = id;
    const sess = loopSession;
    const spoken = cleanForSpeech(text);
    mainContentMount.querySelectorAll(".audio-loop-btn").forEach((b) => {
      const active = b.dataset.loopId === id;
      b.classList.toggle("is-looping", active);
      b.innerHTML = `${active ? PAUSE_ICON : LOOP_ICON}<span>${active ? "Dừng" : "Lặp"}</span>`;
    });
    function run() {
      if (sess !== loopSession) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(spoken);
        u.lang = "en-US";
        u.rate = 0.9;
        let done = false;
        const next = () => {
          if (done || sess !== loopSession) return;
          done = true;
          loopTimer = setTimeout(run, 1800);
        };
        u.onend = next;
        u.onerror = next;
        window.speechSynthesis.speak(u);
      } catch (_) {
        stopLoop(false);
      }
    }
    run();
  }

  function renderPronunSlotHtml(id) {
    const entry = pronunMap.get(id);
    if (!entry) return "";
    if (entry.status === "listening") {
      return `
        <div class="pronun-panel is-listening">
          <div class="pronun-top-row" style="margin-bottom:4px;">
            <div class="pronun-status-left">
              <span class="pronun-rec-dot" aria-hidden="true"></span>
              <strong>Đang nghe… Hãy đọc to mẫu câu này</strong>
            </div>
            <button type="button" class="pronun-mini-btn" data-pb-stop-rec="${APP.escapeHtml(id)}">Dừng</button>
          </div>
          <div class="pronun-detail-line">${entry.interim ? `Đang nghe thấy: <strong>"${APP.escapeHtml(entry.interim)}"</strong>` : "Nói tự nhiên vào micro…"}</div>
        </div>
      `;
    }
    if (entry.status === "error") {
      return `
        <div class="pronun-panel is-error">
          <div class="pronun-top-row" style="margin-bottom:4px;">
            <span class="pronun-verdict-badge">Không ghi âm được</span>
            <button type="button" class="pronun-mini-btn" data-pb-close-rec="${APP.escapeHtml(id)}">&times;</button>
          </div>
          <div class="pronun-detail-line">${APP.escapeHtml(entry.error)}</div>
        </div>
      `;
    }
    if (entry.status === "result" && entry.result) {
      const r = entry.result;
      return `
        <div class="pronun-panel is-${r.level}">
          <div class="pronun-top-row">
            <div class="pronun-status-left">
              <span class="pronun-verdict-badge">${APP.escapeHtml(r.verdict)}</span>
              <span class="pronun-score-value">${r.score}%</span>
            </div>
            <div class="pronun-actions">
              <button type="button" class="pronun-mini-btn" data-pb-close-rec="${APP.escapeHtml(id)}">&times;</button>
            </div>
          </div>
          <div class="pronun-meter-wrap"><div class="pronun-meter-track"><div class="pronun-meter-fill" style="width:${r.score}%;"></div></div></div>
          <div class="pronun-detail-line">Đối chiếu: ${r.tokens.map((t) => `<span class="${t.matched ? "pronun-word-match" : "pronun-word-miss"}">${APP.escapeHtml(t.text)}</span>`).join(" ")}</div>
        </div>
      `;
    }
    return "";
  }

  function updatePronunSlot(id) {
    for (const slot of mainContentMount.querySelectorAll("[data-pb-pronun]")) {
      if (slot.dataset.pbPronun === id) {
        slot.innerHTML = renderPronunSlotHtml(id);
        break;
      }
    }
    mainContentMount.querySelectorAll(".audio-mic-btn").forEach((b) => {
      const active = recordingId === b.dataset.micId;
      b.classList.toggle("is-recording", active);
      b.innerHTML = `${active ? STOP_ICON : MIC_ICON}<span>${active ? "Đang nghe..." : "Đọc"}</span>`;
    });
  }

  function stopPronun(keepResult) {
    if (recTimer) {
      clearTimeout(recTimer);
      recTimer = null;
    }
    const prev = recordingId;
    recordingId = null;
    const r = activeRec;
    activeRec = null;
    if (r) {
      try {
        r.onresult = null;
        r.onerror = null;
        r.onend = null;
        r.stop();
      } catch (_) {}
    }
    if (prev && !keepResult) {
      const cur = pronunMap.get(prev);
      if (cur && cur.status === "listening") pronunMap.delete(prev);
      updatePronunSlot(prev);
    } else if (prev) {
      updatePronunSlot(prev);
    }
  }

  function startPronun(id, text) {
    stopLoop(true);
    if (!SpeechRecognitionCtor) {
      pronunMap.set(id, { status: "error", error: "Vui lòng dùng Chrome hoặc Edge để bật kiểm tra phát âm." });
      updatePronunSlot(id);
      return;
    }
    stopPronun(false);
    recordingId = id;
    pronunMap.set(id, { status: "listening", interim: "" });
    updatePronunSlot(id);

    let finalized = false;
    const rec = new SpeechRecognitionCtor();
    activeRec = rec;
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.maxAlternatives = 3;
    rec.continuous = false;

    recTimer = setTimeout(() => {
      if (activeRec === rec && !finalized) {
        try {
          rec.stop();
        } catch (_) {}
      }
    }, 15000);

    rec.onresult = (ev) => {
      if (activeRec !== rec) return;
      const last = ev.results[ev.results.length - 1];
      if (!last) return;
      const t = last[0] ? String(last[0].transcript || "").trim() : "";
      if (!last.isFinal) {
        const cur = pronunMap.get(id);
        if (cur && cur.status === "listening") {
          cur.interim = t;
          updatePronunSlot(id);
        }
        return;
      }
      finalized = true;
      pronunMap.set(id, { status: "result", result: evaluateSentence(text, t) });
      stopPronun(true);
    };

    rec.onerror = (ev) => {
      if (activeRec !== rec) return;
      finalized = true;
      pronunMap.set(id, {
        status: "error",
        error: ev && ev.error === "not-allowed" ? "Cần cấp quyền Micro (chạy qua localhost hoặc HTTPS)." : "Chưa nghe rõ giọng nói — hãy thử đọc lại nhé!"
      });
      stopPronun(true);
    };

    rec.onend = () => {
      if (activeRec !== rec || finalized) return;
      const cur = pronunMap.get(id);
      if (cur && cur.status === "listening" && cur.interim) {
        pronunMap.set(id, { status: "result", result: evaluateSentence(text, cur.interim) });
      } else {
        pronunMap.set(id, { status: "error", error: "Chưa nghe thấy giọng nói." });
      }
      stopPronun(true);
    };

    try {
      rec.start();
    } catch (_) {
      pronunMap.set(id, { status: "error", error: "Không mở được Micro." });
      stopPronun(true);
    }
  }

  /* ========================================================================
     Rendering
     ======================================================================== */
  function getCategory(id) {
    return store.data.categories.find((c) => c.id === id) || store.data.categories[0];
  }

  function getFilteredPhrases() {
    const q = state.searchQuery.trim().toLowerCase();
    return store.data.phrases.filter((p) => {
      if (state.activeCategoryId === "favorites" && !p.favorite) return false;
      if (state.activeCategoryId !== "all" && state.activeCategoryId !== "favorites" && p.categoryId !== state.activeCategoryId) {
        return false;
      }
      if (q) {
        const hay = `${p.situation} ${p.english} ${p.vietnamese} ${p.avoid}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderSidebarAndBreadcrumb() {
    APP.renderCourseSidebar(sidebarMenuList, "phrasebook");
    breadcrumbNav.innerHTML = `
      <a href="index.html" class="breadcrumb-link">${APP.escapeHtml(APP.DATA.course.title)}</a>
      <span class="breadcrumb-sep" aria-hidden="true">${APP.ICONS.caretRight}</span>
      <span class="breadcrumb-current">Mẫu câu sinh tồn Dev Remote</span>
    `;
  }

  function renderMain() {
    const phrases = store.data.phrases;
    const favCount = phrases.filter((p) => p.favorite).length;
    const filtered = getFilteredPhrases();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const hasPaging = !state.searchQuery.trim() && filtered.length > PAGE_SIZE;

    let visiblePhrases = filtered;
    if (hasPaging && state.page !== "all") {
      const pNum = Math.min(Math.max(parseInt(state.page, 10) || 1, 1), totalPages);
      visiblePhrases = filtered.slice((pNum - 1) * PAGE_SIZE, pNum * PAGE_SIZE);
    }

    const pagerHtml = hasPaging
      ? `
        <div class="termlist-meta-row" style="margin-bottom:14px;">
          <div class="termlist-count">Tổng <strong>${filtered.length}</strong> mẫu câu</div>
          <div class="termlist-pager" role="group" aria-label="Phân trang mẫu câu">
            ${Array.from({ length: totalPages }, (_, i) => {
              const p = String(i + 1);
              const sIdx = i * PAGE_SIZE + 1;
              const eIdx = Math.min((i + 1) * PAGE_SIZE, filtered.length);
              return `<button type="button" class="pager-pill${state.page === p ? " is-active" : ""}" data-pb-page="${p}">Trang ${p} (${sIdx}–${eIdx})</button>`;
            }).join("")}
            <button type="button" class="pager-pill${state.page === "all" ? " is-active" : ""}" data-pb-page="all">Tất cả (${filtered.length})</button>
          </div>
        </div>
      `
      : `<div style="font-size:13px; color:var(--color-text-secondary); margin-bottom:12px;">Đang hiển thị <strong>${filtered.length}</strong> mẫu câu</div>`;

    const chipsHtml = [
      `<button type="button" class="pb-chip${state.activeCategoryId === "all" ? " is-active" : ""}" data-pb-cat="all">Tất cả (${phrases.length})</button>`,
      `<button type="button" class="pb-chip${state.activeCategoryId === "favorites" ? " is-active" : ""}" data-pb-cat="favorites">&#9733; Hay dùng (${favCount})</button>`,
      ...store.data.categories.map((c) => {
        const cnt = phrases.filter((p) => p.categoryId === c.id).length;
        return `
          <button type="button" class="pb-chip${state.activeCategoryId === c.id ? " is-active" : ""}" data-pb-cat="${APP.escapeHtml(c.id)}">
            <span class="pb-dot" style="background-color:${APP.escapeHtml(c.color)};"></span>
            <span>${APP.escapeHtml(c.name)} (${cnt})</span>
          </button>
        `;
      })
    ].join("");

    const cardsHtml =
      visiblePhrases.length > 0
        ? visiblePhrases
            .map((p) => {
              const cat = getCategory(p.categoryId);
              const isLoop = loopingId === p.id;
              const isRec = recordingId === p.id;
              return `
                <article class="contentblock pb-card">
                  <div class="pb-card-top">
                    <div class="pb-card-meta">
                      <span class="pb-cat-badge"><span class="pb-dot" style="background-color:${APP.escapeHtml(cat.color)};"></span>${APP.escapeHtml(cat.name)}</span>
                      <span class="pb-situation">${APP.escapeHtml(p.situation)}</span>
                    </div>
                    <div class="pb-card-actions">
                      ${
                        IS_ADMIN
                          ? `<button type="button" class="pb-mini-btn${p.favorite ? " is-fav" : ""}" data-pb-fav="${APP.escapeHtml(p.id)}" title="Đánh dấu hay dùng">
                              ${p.favorite ? "&#9733; Hay dùng" : "&#9734; Lưu"}
                            </button>`
                          : p.favorite
                            ? `<span class="pb-mini-btn is-fav" style="cursor:default;">&#9733; Hay dùng</span>`
                            : ""
                      }
                      <button type="button" class="pb-mini-btn" data-pb-copy="${APP.escapeHtml(p.id)}" title="Copy dán vào Slack / Teams">Copy</button>
                      ${
                        IS_ADMIN
                          ? `<button type="button" class="pb-mini-btn" data-pb-edit="${APP.escapeHtml(p.id)}">Sửa</button>
                             <button type="button" class="pb-mini-btn is-danger" data-pb-del="${APP.escapeHtml(p.id)}">Xóa</button>`
                          : ""
                      }
                    </div>
                  </div>

                  <p class="pb-english">${formatPhraseHtml(p.english)}</p>
                  <p class="pb-vietnamese">${APP.escapeHtml(p.vietnamese)}</p>

                  ${
                    p.avoid
                      ? `<div class="pb-avoid-box"><strong>Tránh nói thô:</strong> <span>"${APP.escapeHtml(p.avoid)}"</span></div>`
                      : ""
                  }

                  <div class="pb-audio-row">
                    <button type="button" class="audio-btn" data-speak="${APP.escapeHtml(cleanForSpeech(p.english))}" data-lang="en-US">
                      ${APP.ICONS.speaker}<span>US</span>
                    </button>
                    <button type="button" class="audio-btn" data-speak="${APP.escapeHtml(cleanForSpeech(p.english))}" data-lang="en-GB">
                      ${APP.ICONS.speaker}<span>UK</span>
                    </button>
                    <button type="button" class="audio-btn audio-loop-btn${isLoop ? " is-looping" : ""}" data-loop-id="${APP.escapeHtml(p.id)}" data-loop-text="${APP.escapeHtml(p.english)}">
                      ${isLoop ? PAUSE_ICON : LOOP_ICON}<span>${isLoop ? "Dừng" : "Lặp"}</span>
                    </button>
                    <button type="button" class="audio-btn audio-mic-btn${isRec ? " is-recording" : ""}" data-mic-id="${APP.escapeHtml(p.id)}" data-mic-text="${APP.escapeHtml(p.english)}">
                      ${isRec ? STOP_ICON : MIC_ICON}<span>${isRec ? "Đang nghe..." : "Đọc"}</span>
                    </button>
                  </div>

                  <div class="pronun-panel-slot" data-pb-pronun="${APP.escapeHtml(p.id)}">${renderPronunSlotHtml(p.id)}</div>
                </article>
              `;
            })
            .join("")
        : `<div class="contentblock empty-state"><h3>Không tìm thấy mẫu câu phù hợp</h3><p>Thử đổi từ khóa tìm kiếm hoặc thêm mẫu câu mới của riêng bạn vào <code>data/phrasebook.json</code>.</p></div>`;

    mainContentMount.innerHTML = `
      <div class="pb-hero">
        <div>
          <h1 class="learncourse-heading-xl">Mẫu câu "Sinh tồn" cho Dev Remote</h1>
          <p class="pb-subtitle">Các khung câu giao tiếp tự nhiên để họp Zoom/Meet, nhắn Slack, báo bug và review PR — bấm <strong>Copy</strong> dùng ngay hoặc bấm <strong>Đọc</strong> để luyện nói.</p>
        </div>
        ${IS_ADMIN ? `<button type="button" class="btn btn-primary" id="pbAddBtn">+ Thêm mẫu câu</button>` : ""}
      </div>

      ${store.renderBarHtml(APP.escapeHtml)}

      <div class="pb-chips-row">${chipsHtml}</div>

      <div class="pb-toolbar">
        <div class="search-input-wrap">
          <input type="text" class="form-control" id="pbSearchInput" placeholder="Tìm tình huống (VD: mạng lag, trễ deadline, PR, AWS, nghỉ phép)..." value="${APP.escapeHtml(state.searchQuery)}" />
          <span class="search-input-icon" aria-hidden="true">${APP.ICONS.search}</span>
        </div>
      </div>

      ${pagerHtml}
      ${cardsHtml}
      ${hasPaging ? pagerHtml : ""}
    `;

    const searchInput = document.getElementById("pbSearchInput");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        state.searchQuery = e.target.value;
        const pos = e.target.selectionStart;
        renderMain();
        const refreshed = document.getElementById("pbSearchInput");
        if (refreshed) {
          refreshed.focus();
          if (typeof pos === "number") refreshed.setSelectionRange(pos, pos);
        }
      });
    }
  }

  /* ========================================================================
     Modal & Event Delegation
     ======================================================================== */
  function openPhraseModal(phrase) {
    if (!IS_ADMIN) return;
    const isEdit = Boolean(phrase);
    pbFormId.value = isEdit ? phrase.id : "";
    phraseModalTitle.textContent = isEdit ? "Chỉnh sửa mẫu câu" : "Thêm mẫu câu sinh tồn mới";
    phraseModalSubmitBtn.textContent = isEdit ? "Cập nhật JSON" : "Lưu vào JSON";

    const defaultCat = isEdit
      ? phrase.categoryId
      : state.activeCategoryId !== "all" && state.activeCategoryId !== "favorites"
        ? state.activeCategoryId
        : store.data.categories[0].id;

    pbCategorySelect.innerHTML = store.data.categories
      .map((c) => `<option value="${APP.escapeHtml(c.id)}"${c.id === defaultCat ? " selected" : ""}>${APP.escapeHtml(c.name)}</option>`)
      .join("");
    pbSituationInput.value = isEdit ? phrase.situation : "";
    pbEnglishInput.value = isEdit ? phrase.english : "";
    pbVietnameseInput.value = isEdit ? phrase.vietnamese : "";
    pbAvoidInput.value = isEdit ? phrase.avoid || "" : "";
    phraseFormModal.hidden = false;
    pbSituationInput.focus();
  }

  function closePhraseModal() {
    phraseFormModal.hidden = true;
  }

  phraseModalCloseBtn.addEventListener("click", closePhraseModal);
  phraseModalCancelBtn.addEventListener("click", closePhraseModal);
  phraseFormModal.addEventListener("click", (e) => {
    if (e.target === phraseFormModal) closePhraseModal();
  });

  phraseForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!IS_ADMIN) return;
    const editId = pbFormId.value.trim();
    const payload = {
      categoryId: pbCategorySelect.value,
      situation: pbSituationInput.value.trim(),
      english: pbEnglishInput.value.trim(),
      vietnamese: pbVietnameseInput.value.trim(),
      avoid: pbAvoidInput.value.trim()
    };
    if (!payload.situation || !payload.english) return;

    if (editId) {
      const target = store.data.phrases.find((p) => p.id === editId);
      if (target) Object.assign(target, payload);
      await store.save();
      APP.showToast("Đã cập nhật mẫu câu vào JSON!");
    } else {
      store.data.phrases.unshift({
        id: `pb-${Date.now().toString(36)}`,
        ...payload,
        favorite: true
      });
      await store.save();
      APP.showToast("Đã thêm mẫu câu mới vào JSON!");
    }
    closePhraseModal();
    renderMain();
  });

  mainContentMount.addEventListener("click", async (e) => {
    /* Unified JSON DB Bar actions */
    const jdbBtn = e.target.closest("[data-jdb-action]");
    if (jdbBtn) {
      const act = jdbBtn.dataset.jdbAction;
      if (act === "connect") {
        const res = await store.connectFile();
        if (res.ok) APP.showToast(`Đã kết nối trực tiếp với ${res.fileName}!`);
        else if (res.reason === "unsupported") APP.showToast("Trình duyệt chưa hỗ trợ ghi file trực tiếp — hãy dùng nút Tải phrasebook.json!");
        renderMain();
      } else if (act === "export") {
        store.exportFile();
        APP.showToast("Đã tải file phrasebook.json!");
      } else if (act === "import") {
        pbImportJsonInput.click();
      } else if (act === "reload") {
        try {
          await store.reloadOriginal();
          APP.showToast("Đã đồng bộ lại từ data/phrasebook.json gốc!");
          renderMain();
        } catch (_) {
          APP.showToast("Không tải lại được file gốc (nếu mở file:// hãy dùng Nhập JSON).");
        }
      }
      return;
    }

    if (e.target.closest("#pbAddBtn")) {
      openPhraseModal(null);
      return;
    }

    const catBtn = e.target.closest("[data-pb-cat]");
    if (catBtn) {
      state.activeCategoryId = catBtn.dataset.pbCat;
      state.page = "1";
      renderMain();
      return;
    }

    const pageBtn = e.target.closest("[data-pb-page]");
    if (pageBtn) {
      state.page = pageBtn.dataset.pbPage;
      renderMain();
      const sc = document.getElementById("mainScrollArea");
      if (sc) sc.scrollTop = 0;
      return;
    }

    const favBtn = e.target.closest("[data-pb-fav]");
    if (favBtn) {
      if (!IS_ADMIN) return;
      const p = store.data.phrases.find((x) => x.id === favBtn.dataset.pbFav);
      if (!p) return;
      p.favorite = !p.favorite;
      await store.save();
      renderMain();
      return;
    }

    const copyBtn = e.target.closest("[data-pb-copy]");
    if (copyBtn) {
      const p = store.data.phrases.find((x) => x.id === copyBtn.dataset.pbCopy);
      if (!p) return;
      try {
        await navigator.clipboard.writeText(p.english);
        APP.showToast("Đã copy mẫu câu — dán vào Slack/Teams ngay!");
      } catch (_) {
        APP.showToast("Không copy tự động được — hãy bôi đen copy nhé.");
      }
      return;
    }

    const editBtn = e.target.closest("[data-pb-edit]");
    if (editBtn) {
      if (!IS_ADMIN) return;
      const p = store.data.phrases.find((x) => x.id === editBtn.dataset.pbEdit);
      if (p) openPhraseModal(p);
      return;
    }

    const delBtn = e.target.closest("[data-pb-del]");
    if (delBtn) {
      if (!IS_ADMIN) return;
      const p = store.data.phrases.find((x) => x.id === delBtn.dataset.pbDel);
      if (!p) return;
      if (!window.confirm(`Xóa mẫu câu "${p.situation}" khỏi JSON?`)) return;
      store.data.phrases = store.data.phrases.filter((x) => x.id !== p.id);
      await store.save();
      APP.showToast("Đã xóa mẫu câu khỏi JSON!");
      renderMain();
      return;
    }

    const loopBtn = e.target.closest(".audio-loop-btn");
    if (loopBtn) {
      const id = loopBtn.dataset.loopId;
      if (loopingId === id) stopLoop(true);
      else startLoop(id, loopBtn.dataset.loopText);
      return;
    }

    const micBtn = e.target.closest(".audio-mic-btn");
    if (micBtn) {
      const id = micBtn.dataset.micId;
      if (recordingId === id) stopPronun(false);
      else startPronun(id, micBtn.dataset.micText);
      return;
    }

    const stopRecBtn = e.target.closest("[data-pb-stop-rec]");
    if (stopRecBtn) {
      stopPronun(false);
      return;
    }

    const closeRecBtn = e.target.closest("[data-pb-close-rec]");
    if (closeRecBtn) {
      const id = closeRecBtn.dataset.pbCloseRec;
      if (recordingId === id) stopPronun(false);
      pronunMap.delete(id);
      updatePronunSlot(id);
    }
  });

  pbImportJsonInput.addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    pbImportJsonInput.value = "";
    if (!file) return;
    try {
      await store.importFile(file);
      APP.showToast(`Đã nhập ${store.data.phrases.length} mẫu câu từ ${file.name}!`);
      renderMain();
    } catch (_) {
      APP.showToast("File JSON không hợp lệ.");
    }
  });

  window.addEventListener("pagehide", () => {
    stopLoop(true);
    stopPronun(false);
  });

  (async function start() {
    renderSidebarAndBreadcrumb();
    await store.load();
    renderMain();
  })();
})();
