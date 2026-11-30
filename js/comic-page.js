/* comic.html — 20 Short Stories, Funny Anecdotes & Fun Facts Reader with Full Audio Narration */
(function () {
  "use strict";

  const APP = window.BT_TOEIC_APP;
  const COMIC = window.BT_TOEIC_COMIC_DATA;
  const STORIES = COMIC.STORIES;
  const CATEGORIES = COMIC.CATEGORIES;

  const READ_KEY = "bt_toeic_comic_read_v1";
  const FAV_KEY = "bt_toeic_comic_fav_v1";
  const SETTINGS_KEY = "bt_toeic_comic_settings_v1";

  const PLAY_ICON = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>`;
  const PAUSE_ICON = `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect></svg>`;
  const TEMP_ADD_ICON = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`;
  const TEMP_ADDED_ICON = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;

  function loadSet(key) {
    try {
      const arr = JSON.parse(localStorage.getItem(key) || "[]");
      if (Array.isArray(arr)) return new Set(arr);
    } catch (_) {}
    return new Set();
  }

  function saveSet(key, set) {
    try {
      localStorage.setItem(key, JSON.stringify([...set]));
    } catch (_) {}
  }

  function loadSettings() {
    const defaults = {
      accent: "en-US",
      rate: 0.92,
      speakVi: false,
      maskVi: false
    };
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null");
      if (saved && typeof saved === "object") return { ...defaults, ...saved };
    } catch (_) {}
    return defaults;
  }

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (_) {}
  }

  const requestedId = APP.getQueryParam("story", STORIES[0].id);
  let activeStory = STORIES.find((s) => s.id === requestedId) || STORIES[0];
  let sidebarFilter = "all"; // "all" | "daily" | "funny" | "facts" | "fav"
  let readSet = loadSet(READ_KEY);
  let favSet = loadSet(FAV_KEY);
  let settings = loadSettings();

  /* Story Audio Narration state */
  let isPlaying = false;
  let speakingPanelIdx = -1;
  let audioSessionId = 0;
  let stepTimerId = null;
  let watchdogId = null;
  let statusText = "Bấm phát để nghe toàn bộ câu chuyện";

  /* DOM Refs */
  const comicSidebarList = document.getElementById("comicSidebarList");
  const breadcrumbNav = document.getElementById("breadcrumbNav");
  const prevStoryLink = document.getElementById("prevStoryLink");
  const nextStoryLink = document.getElementById("nextStoryLink");
  const mainContentMount = document.getElementById("mainContentMount");
  const mainScrollArea = document.getElementById("mainScrollArea");
  const completeAndNextBtn = document.getElementById("completeAndNextBtn");

  APP.initSharedShell({
    onProgressReset: () => {
      readSet = new Set();
      favSet = new Set();
      saveSet(READ_KEY, readSet);
      saveSet(FAV_KEY, favSet);
      renderAll();
    }
  });

  /* ========================================================================
     Audio Narration Engine
     ======================================================================== */
  function pickVoice(langCode) {
    if (!("speechSynthesis" in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    const target = String(langCode || "en-US").toLowerCase();
    const prefix = target.slice(0, 2);
    return (
      voices.find((v) => v.lang && v.lang.toLowerCase() === target) ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(prefix)) ||
      null
    );
  }

  function clearAudioTimers(cancelSpeech) {
    if (stepTimerId !== null) {
      clearTimeout(stepTimerId);
      stepTimerId = null;
    }
    if (watchdogId !== null) {
      clearTimeout(watchdogId);
      watchdogId = null;
    }
    if (cancelSpeech && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }

  function stopStoryAudio(reasonText) {
    isPlaying = false;
    audioSessionId++;
    clearAudioTimers(true);
    speakingPanelIdx = -1;
    statusText = reasonText || "Đã tạm dừng";
    syncPlayerUi();
  }

  function speakUtterance(text, lang, rate, sessionId, onDone) {
    if (sessionId !== audioSessionId || !isPlaying) return;
    if (lang === "vi-VN" && !pickVoice("vi-VN")) {
      stepTimerId = setTimeout(() => {
        if (sessionId === audioSessionId && isPlaying) onDone();
      }, 1100);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      u.rate = rate;
      const v = pickVoice(lang);
      if (v) u.voice = v;
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        if (watchdogId !== null) {
          clearTimeout(watchdogId);
          watchdogId = null;
        }
        if (sessionId === audioSessionId && isPlaying) onDone();
      };
      u.onend = done;
      u.onerror = done;
      watchdogId = setTimeout(done, Math.min(20000, Math.max(5000, text.length * 130)));
      window.speechSynthesis.speak(u);
    } catch (_) {
      onDone();
    }
  }

  function playFromPanel(panelIdx) {
    if (!("speechSynthesis" in window)) {
      APP.showToast("Trình duyệt không hỗ trợ đọc giọng nói");
      return;
    }
    const panels = activeStory.panels;
    if (panelIdx < 0 || panelIdx >= panels.length) {
      stopStoryAudio("Đã nghe xong câu chuyện!");
      APP.showToast("Đã nghe xong câu chuyện!");
      return;
    }

    clearAudioTimers(true);
    isPlaying = true;
    speakingPanelIdx = panelIdx;
    const mySession = ++audioSessionId;
    const panel = panels[panelIdx];
    statusText = `Đang đọc đoạn ${panelIdx + 1}/${panels.length} (${settings.accent === "en-GB" ? "UK" : "US"})`;
    syncPlayerUi();

    const activeCard = mainContentMount.querySelector(`.comic-panel[data-panel-idx="${panelIdx}"]`);
    if (activeCard) {
      activeCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    speakUtterance(panel.en, settings.accent, settings.rate, mySession, () => {
      if (mySession !== audioSessionId || !isPlaying) return;
      if (settings.speakVi && panel.vi) {
        statusText = `Đang đọc bản dịch đoạn ${panelIdx + 1}/${panels.length}`;
        syncPlayerUi();
        stepTimerId = setTimeout(() => {
          speakUtterance(panel.vi, "vi-VN", Math.min(1.05, Math.max(0.88, settings.rate)), mySession, () => {
            stepTimerId = setTimeout(() => playFromPanel(panelIdx + 1), 650);
          });
        }, 450);
      } else {
        stepTimerId = setTimeout(() => playFromPanel(panelIdx + 1), 700);
      }
    });
  }

  function syncPlayerUi() {
    const playBtn = document.getElementById("comicPlayStoryBtn");
    if (playBtn) {
      playBtn.classList.toggle("is-playing", isPlaying);
      playBtn.innerHTML = isPlaying
        ? `${PAUSE_ICON}<span>Tạm dừng</span>`
        : `${PLAY_ICON}<span>Nghe cả câu chuyện</span>`;
    }
    const statusEl = document.getElementById("comicPlayerStatus");
    if (statusEl) statusEl.textContent = statusText;

    mainContentMount.querySelectorAll(".comic-panel").forEach((el) => {
      const idx = parseInt(el.dataset.panelIdx, 10);
      el.classList.toggle("is-speaking", isPlaying && idx === speakingPanelIdx);
    });
  }

  /* ========================================================================
     Temp Queue Sync (for Story Key Vocab)
     ======================================================================== */
  function syncTempQueueUi() {
    const queue = APP.loadTempPodcastQueue();
    const idSet = new Set(queue.map((x) => x.id));
    mainContentMount.querySelectorAll(".audio-temp-btn").forEach((btn) => {
      const inTemp = idSet.has(btn.dataset.tempId);
      btn.classList.toggle("is-in-temp", inTemp);
      btn.setAttribute("aria-pressed", String(inTemp));
      btn.innerHTML = `${inTemp ? TEMP_ADDED_ICON : TEMP_ADD_ICON}<span>${inTemp ? "Đã thêm" : "Nghe tạm"}</span>`;
    });
  }

  window.addEventListener("focus", syncTempQueueUi);

  /* ========================================================================
     Rendering
     ======================================================================== */
  function getCategoryLabel(catId) {
    const found = CATEGORIES.find((c) => c.id === catId);
    return found ? found.label : catId;
  }

  function getSidebarStories() {
    if (sidebarFilter === "all") return STORIES;
    if (sidebarFilter === "fav") return STORIES.filter((s) => favSet.has(s.id));
    return STORIES.filter((s) => s.category === sidebarFilter);
  }

  function renderSidebar() {
    const readCount = readSet.size;
    const total = STORIES.length;
    const pct = Math.round((readCount / total) * 100);
    const list = getSidebarStories();

    const chips = [
      { id: "all", label: `Tất cả (${total})` },
      { id: "daily", label: "Đời sống" },
      { id: "funny", label: "Truyện vui" },
      { id: "facts", label: "Fun Facts" },
      { id: "fav", label: `★ (${favSet.size})` }
    ];

    const chipsHtml = chips
      .map(
        (c) =>
          `<button type="button" class="comic-filter-chip${sidebarFilter === c.id ? " is-active" : ""}" data-comic-filter="${c.id}">${APP.escapeHtml(c.label)}</button>`
      )
      .join("");

    const itemsHtml =
      list.length > 0
        ? list
            .map((story) => {
              const isActive = story.id === activeStory.id;
              const isDone = readSet.has(story.id);
              const storyNum = STORIES.indexOf(story) + 1;
              return `
                <button type="button" class="sidebar-activity-item${isActive ? " is-active" : ""}" data-comic-id="${APP.escapeHtml(story.id)}">
                  <span class="learncourse-activity-icon${isDone ? " completed" : ""}" aria-hidden="true" style="font-size:10.5px; font-weight:700;">
                    ${isDone ? APP.ICONS.check : storyNum}
                  </span>
                  <span style="flex:1; min-width:0; line-height:1.35;">
                    <strong style="display:block; font-size:12.5px;">${APP.escapeHtml(story.title)}</strong>
                    <span style="font-size:11.5px; opacity:0.8;">${APP.escapeHtml(story.titleVi)}</span>
                  </span>
                </button>
              `;
            })
            .join("")
        : `<div style="padding:14px 12px; font-size:12.5px; color:var(--color-text-muted);">Chưa có truyện nào trong mục này.</div>`;

    comicSidebarList.innerHTML = `
      <div style="padding: 6px 12px 10px; font-size: 12px; color: var(--color-text-secondary);">
        <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
          <span>Tiến độ đọc Comic</span>
          <strong>${readCount}/${total} (${pct}%)</strong>
        </div>
        <div class="progress-track" style="height: 7px;">
          <div class="progress-bar" style="width:${pct}%;"></div>
        </div>
      </div>
      <div class="comic-sidebar-filters">${chipsHtml}</div>
      ${itemsHtml}
    `;
  }

  function renderHeaderNav() {
    document.title = `${activeStory.title} - Comic - BT TOEIC`;
    breadcrumbNav.innerHTML = `
      <a href="index.html" class="breadcrumb-link">${APP.escapeHtml(APP.DATA.course.title)}</a>
      <span class="breadcrumb-sep" aria-hidden="true">${APP.ICONS.caretRight}</span>
      <a href="comic.html" class="breadcrumb-link">Comic</a>
      <span class="breadcrumb-sep" aria-hidden="true">${APP.ICONS.caretRight}</span>
      <span class="breadcrumb-current">${APP.escapeHtml(activeStory.title)}</span>
    `;

    const idx = STORIES.findIndex((s) => s.id === activeStory.id);
    if (idx > 0) {
      prevStoryLink.href = `comic.html?story=${encodeURIComponent(STORIES[idx - 1].id)}`;
      prevStoryLink.dataset.comicJump = STORIES[idx - 1].id;
      prevStoryLink.style.opacity = "1";
      prevStoryLink.style.pointerEvents = "auto";
    } else {
      prevStoryLink.removeAttribute("href");
      prevStoryLink.style.opacity = "0.4";
      prevStoryLink.style.pointerEvents = "none";
    }

    if (idx < STORIES.length - 1) {
      nextStoryLink.href = `comic.html?story=${encodeURIComponent(STORIES[idx + 1].id)}`;
      nextStoryLink.dataset.comicJump = STORIES[idx + 1].id;
      nextStoryLink.style.opacity = "1";
      nextStoryLink.style.pointerEvents = "auto";
    } else {
      nextStoryLink.removeAttribute("href");
      nextStoryLink.style.opacity = "0.4";
      nextStoryLink.style.pointerEvents = "none";
    }
  }

  function renderMain() {
    const isRead = readSet.has(activeStory.id);
    const isFav = favSet.has(activeStory.id);
    const storyNum = STORIES.indexOf(activeStory) + 1;
    const tempIdSet = new Set(APP.loadTempPodcastQueue().map((x) => x.id));

    const panelsHtml = activeStory.panels
      .map(
        (panel, idx) => `
          <article class="comic-panel${isPlaying && speakingPanelIdx === idx ? " is-speaking" : ""}" data-panel-idx="${idx}">
            <div class="comic-panel-top">
              <div class="comic-panel-badge-row">
                <span class="comic-panel-num">#${idx + 1}</span>
                <span class="comic-panel-speaker">${APP.escapeHtml(panel.speaker || "Story")}</span>
              </div>
              <button type="button" class="audio-btn" data-play-panel="${idx}" title="Nghe từ đoạn này">
                ${APP.ICONS.speaker}<span>Nghe</span>
              </button>
            </div>
            <p class="comic-panel-en">${APP.escapeHtml(panel.en)}</p>
            <p class="comic-panel-vi${settings.maskVi ? " is-masked" : ""}" title="${settings.maskVi ? "Di chuột hoặc chạm để xem nghĩa" : ""}">${APP.escapeHtml(panel.vi)}</p>
          </article>
        `
      )
      .join("");

    const vocabHtml =
      Array.isArray(activeStory.vocab) && activeStory.vocab.length > 0
        ? `
          <section class="contentblock comic-vocab-card" aria-label="Từ vựng hay trong truyện">
            <h2 class="comic-vocab-title">Từ vựng &amp; Cụm hay trong truyện (${activeStory.vocab.length})</h2>
            <div class="comic-vocab-grid">
              ${activeStory.vocab
                .map((v, vIdx) => {
                  const tempId = APP.makeTempQueueId("starter", activeStory.id, v.word);
                  const inTemp = tempIdSet.has(tempId);
                  return `
                    <div class="comic-vocab-item">
                      <div class="comic-vocab-head">
                        <span class="comic-vocab-word">${APP.escapeHtml(v.word)}</span>
                        <div class="comic-vocab-btns">
                          <button type="button" class="audio-btn" data-speak="${APP.escapeHtml(v.word)}" data-lang="${settings.accent}" title="Nghe phát âm">${APP.ICONS.speaker}</button>
                          <button type="button" class="audio-btn audio-temp-btn${inTemp ? " is-in-temp" : ""}" data-temp-id="${APP.escapeHtml(tempId)}" data-vocab-idx="${vIdx}" aria-pressed="${inTemp}">
                            ${inTemp ? TEMP_ADDED_ICON : TEMP_ADD_ICON}<span>${inTemp ? "Đã thêm" : "Nghe tạm"}</span>
                          </button>
                        </div>
                      </div>
                      <div class="comic-vocab-meaning">${APP.escapeHtml(v.meaning)}</div>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </section>
        `
        : "";

    mainContentMount.innerHTML = `
      <section class="comic-hero" style="background: ${activeStory.accent};">
        <div class="comic-hero-top">
          <div class="comic-hero-meta">
            <span class="comic-hero-pill">Truyện #${storyNum}/20</span>
            <span class="comic-hero-pill">${APP.escapeHtml(getCategoryLabel(activeStory.category))}</span>
            <span class="comic-hero-pill">Trình độ ${APP.escapeHtml(activeStory.level)} &bull; ${APP.escapeHtml(activeStory.readTime)}</span>
          </div>
          <div class="comic-hero-actions">
            <button type="button" class="comic-hero-btn${isFav ? " is-active" : ""}" id="comicFavBtn">
              ${isFav ? "&#9733; Đã lưu" : "&#9734; Lưu"}
            </button>
            <button type="button" class="comic-hero-btn${isRead ? " is-active" : ""}" id="comicReadBtn">
              ${isRead ? "&#10003; Đã đọc" : "Đánh dấu đã đọc"}
            </button>
          </div>
        </div>
        <h1 class="comic-hero-title">${APP.escapeHtml(activeStory.title)}</h1>
        <p class="comic-hero-subtitle">${APP.escapeHtml(activeStory.titleVi)}</p>
      </section>

      <section class="contentblock comic-player-card" aria-label="Trình phát âm thanh câu chuyện">
        <div class="comic-player-main">
          <div class="comic-player-left">
            <button type="button" class="comic-play-btn${isPlaying ? " is-playing" : ""}" id="comicPlayStoryBtn">
              ${isPlaying ? PAUSE_ICON : PLAY_ICON}
              <span>${isPlaying ? "Tạm dừng" : "Nghe cả câu chuyện"}</span>
            </button>
            <button type="button" class="comic-step-btn" id="comicReplayBtn">Nghe lại từ đầu</button>
          </div>
          <span class="comic-player-status" id="comicPlayerStatus">${APP.escapeHtml(statusText)}</span>
        </div>

        <div class="comic-player-options">
          <div class="audio-setting-group">
            <span class="audio-setting-label">Giọng đọc:</span>
            <div class="audio-pill-group">
              <button type="button" class="pager-pill${settings.accent === "en-US" ? " is-active" : ""}" data-comic-accent="en-US">US</button>
              <button type="button" class="pager-pill${settings.accent === "en-GB" ? " is-active" : ""}" data-comic-accent="en-GB">UK</button>
            </div>
          </div>

          <div class="audio-setting-group">
            <span class="audio-setting-label">Tốc độ:</span>
            <div class="audio-pill-group">
              <button type="button" class="pager-pill${settings.rate === 0.75 ? " is-active" : ""}" data-comic-rate="0.75">Chậm</button>
              <button type="button" class="pager-pill${settings.rate === 0.92 ? " is-active" : ""}" data-comic-rate="0.92">Vừa</button>
              <button type="button" class="pager-pill${settings.rate === 1.1 ? " is-active" : ""}" data-comic-rate="1.1">Nhanh</button>
            </div>
          </div>

          <div class="audio-setting-group">
            <span class="audio-setting-label">Bản dịch:</span>
            <div class="audio-pill-group">
              <button type="button" class="pager-pill${settings.speakVi ? " is-active" : ""}" id="comicToggleSpeakViBtn">Đọc kèm tiếng Việt</button>
              <button type="button" class="pager-pill${settings.maskVi ? " is-active" : ""}" id="comicToggleMaskViBtn">${settings.maskVi ? "Đang làm mờ dịch" : "Làm mờ bản dịch"}</button>
            </div>
          </div>
        </div>
      </section>

      <section class="comic-panels-grid" aria-label="Nội dung câu chuyện">
        ${panelsHtml}
      </section>

      ${vocabHtml}
    `;
  }

  function renderAll() {
    renderSidebar();
    renderHeaderNav();
    renderMain();
  }

  function switchStory(storyId) {
    const found = STORIES.find((s) => s.id === storyId);
    if (!found) return;
    stopStoryAudio("Bấm phát để nghe toàn bộ câu chuyện");
    activeStory = found;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("story", activeStory.id);
      window.history.replaceState({}, "", url.pathname + url.search);
    } catch (_) {}
    renderAll();
    if (mainScrollArea) mainScrollArea.scrollTop = 0;
  }

  /* ========================================================================
     Events
     ======================================================================== */
  comicSidebarList.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-comic-filter]");
    if (chip) {
      sidebarFilter = chip.dataset.comicFilter;
      renderSidebar();
      return;
    }
    const btn = e.target.closest("[data-comic-id]");
    if (!btn) return;
    switchStory(btn.dataset.comicId);
    const wrapper = document.getElementById("learnCourseWrapper");
    if (wrapper) wrapper.classList.remove("is-mobile-open");
  });

  [prevStoryLink, nextStoryLink].forEach((link) => {
    link.addEventListener("click", (e) => {
      if (link.dataset.comicJump) {
        e.preventDefault();
        switchStory(link.dataset.comicJump);
      }
    });
  });

  mainContentMount.addEventListener("click", (e) => {
    if (e.target.closest("#comicPlayStoryBtn")) {
      if (isPlaying) stopStoryAudio("Đã tạm dừng");
      else playFromPanel(speakingPanelIdx >= 0 ? speakingPanelIdx : 0);
      return;
    }
    if (e.target.closest("#comicReplayBtn")) {
      playFromPanel(0);
      return;
    }

    const panelPlayBtn = e.target.closest("[data-play-panel]");
    if (panelPlayBtn) {
      const idx = parseInt(panelPlayBtn.dataset.playPanel, 10);
      if (!isNaN(idx)) playFromPanel(idx);
      return;
    }

    const accentBtn = e.target.closest("[data-comic-accent]");
    if (accentBtn) {
      settings.accent = accentBtn.dataset.comicAccent;
      saveSettings();
      const wasPlaying = isPlaying;
      const curIdx = speakingPanelIdx >= 0 ? speakingPanelIdx : 0;
      renderMain();
      if (wasPlaying) playFromPanel(curIdx);
      return;
    }

    const rateBtn = e.target.closest("[data-comic-rate]");
    if (rateBtn) {
      settings.rate = parseFloat(rateBtn.dataset.comicRate);
      saveSettings();
      const wasPlaying = isPlaying;
      const curIdx = speakingPanelIdx >= 0 ? speakingPanelIdx : 0;
      renderMain();
      if (wasPlaying) playFromPanel(curIdx);
      return;
    }

    if (e.target.closest("#comicToggleSpeakViBtn")) {
      settings.speakVi = !settings.speakVi;
      saveSettings();
      renderMain();
      APP.showToast(settings.speakVi ? "Đã bật đọc kèm bản dịch tiếng Việt" : "Chỉ đọc tiếng Anh");
      return;
    }

    if (e.target.closest("#comicToggleMaskViBtn")) {
      settings.maskVi = !settings.maskVi;
      saveSettings();
      renderMain();
      return;
    }

    if (e.target.closest("#comicFavBtn")) {
      if (favSet.has(activeStory.id)) {
        favSet.delete(activeStory.id);
        APP.showToast("Đã bỏ khỏi mục yêu thích");
      } else {
        favSet.add(activeStory.id);
        APP.showToast("Đã lưu truyện vào mục yêu thích");
      }
      saveSet(FAV_KEY, favSet);
      renderSidebar();
      renderMain();
      return;
    }

    if (e.target.closest("#comicReadBtn")) {
      if (readSet.has(activeStory.id)) readSet.delete(activeStory.id);
      else readSet.add(activeStory.id);
      saveSet(READ_KEY, readSet);
      renderSidebar();
      renderMain();
      return;
    }

    const tempBtn = e.target.closest(".audio-temp-btn");
    if (tempBtn) {
      e.stopPropagation();
      const vIdx = parseInt(tempBtn.dataset.vocabIdx, 10);
      const v = activeStory.vocab && activeStory.vocab[vIdx];
      if (!v) return;
      const tempId = APP.makeTempQueueId("starter", activeStory.id, v.word);
      const res = APP.toggleTempPodcastItem({
        id: tempId,
        source: "starter",
        sourceLabel: `Comic • ${activeStory.title}`,
        topicId: activeStory.id,
        word: v.word,
        pos: "",
        phonetic: "",
        meaning: v.meaning,
        examples: [],
        image: ""
      });
      syncTempQueueUi();
      APP.showToast(
        res.added
          ? `Đã thêm "${v.word}" vào Nghe tạm (${res.count} mục)`
          : `Đã bỏ "${v.word}" khỏi Nghe tạm (${res.count} mục)`
      );
      return;
    }

    if (e.target.closest("[data-speak]")) {
      if (isPlaying) stopStoryAudio("Đã tạm dừng");
    }
  });

  completeAndNextBtn.addEventListener("click", () => {
    readSet.add(activeStory.id);
    saveSet(READ_KEY, readSet);
    const idx = STORIES.findIndex((s) => s.id === activeStory.id);
    if (idx < STORIES.length - 1) {
      APP.showToast(`Đã đọc xong "${activeStory.title}"!`);
      switchStory(STORIES[idx + 1].id);
    } else {
      APP.showToast("Chúc mừng! Bạn đã đọc hết cả 20 câu chuyện Comic!");
      renderSidebar();
      renderMain();
    }
  });

  window.addEventListener("pagehide", () => stopStoryAudio("Đã dừng"));
  window.addEventListener("beforeunload", () => stopStoryAudio("Đã dừng"));

  renderAll();
})();
