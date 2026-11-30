/* podcast.html — Hands-free Vocab Audio Playlist (Podcast Mode) */
(function () {
  "use strict";

  const APP = window.BT_TOEIC_APP;
  const SETTINGS_KEY = "bt_toeic_podcast_settings_v1";

  const DEFAULT_SETTINGS = {
    accent: "en-US", // "en-US" | "en-GB" | "both"
    repeatCount: 2, // 1 | 2 | 3
    rate: 0.92, // 0.75 | 0.92 | 1.12
    pauseSec: 1.5, // 1 | 1.5 | 2.5
    speakMeaning: true,
    speakExample: false,
    maskMeaning: false,
    repeatMode: "list", // "list" | "one" | "once"
    shuffled: false
  };

  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null");
      if (saved && typeof saved === "object") {
        return { ...DEFAULT_SETTINGS, ...saved };
      }
    } catch (_) {
      /* ignore */
    }
    return { ...DEFAULT_SETTINGS };
  }

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
    } catch (_) {
      /* ignore */
    }
  }

  const rawListParam = APP.getQueryParam("list", "1");
  const initialListKey =
    rawListParam === "temp"
      ? "temp"
      : rawListParam === "all"
        ? "all"
        : String(Math.min(Math.max(parseInt(rawListParam, 10) || 1, 1), APP.VOCAB_LISTS.length));

  const state = {
    listKey: initialListKey, // "temp" | "all" | "1".."23"
    tempSourceFilter: "all", // "all" | "toeic" | "software"
    settings: loadSettings(),
    playlist: [],
    currentIndex: 0,
    isPlaying: false,
    phaseText: "Sẵn sàng phát",
    queueFilter: "",
    sleepMinutes: 0, // 0 = off
    sleepEndAt: 0,
    sleepCountdownText: "",
    hasViVoice: false
  };

  let playSessionId = 0;
  let stepTimerId = null;
  let watchdogTimerId = null;
  let sleepIntervalId = null;
  let wakeLockSentinel = null;
  let activeUtterance = null;

  /* DOM Refs */
  const podcastSidebarList = document.getElementById("podcastSidebarList");
  const breadcrumbNav = document.getElementById("breadcrumbNav");
  const openFlashcardsLink = document.getElementById("openFlashcardsLink");
  const mainContentMount = document.getElementById("mainContentMount");

  APP.initSharedShell();

  /* ========================================================================
     Voices & Text Cleaning Helpers
     ======================================================================== */
  function getVoicesSafe() {
    if (!("speechSynthesis" in window)) return [];
    try {
      return window.speechSynthesis.getVoices() || [];
    } catch (_) {
      return [];
    }
  }

  function pickVoice(langCode) {
    const voices = getVoicesSafe();
    const target = String(langCode || "en-US").toLowerCase();
    const prefix = target.slice(0, 2);
    return (
      voices.find((v) => v.lang && v.lang.toLowerCase() === target) ||
      voices.find((v) => v.lang && v.lang.toLowerCase().replace("_", "-") === target) ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(prefix)) ||
      null
    );
  }

  function detectViVoice() {
    const vi = pickVoice("vi-VN");
    state.hasViVoice = Boolean(vi);
  }

  if ("speechSynthesis" in window) {
    detectViVoice();
    window.speechSynthesis.onvoiceschanged = () => {
      const prev = state.hasViVoice;
      detectViVoice();
      if (prev !== state.hasViVoice) renderSettingsSectionOnly();
    };
  }

  function cleanVietnameseMeaning(rawMeaning) {
    const firstLine = String(rawMeaning || "").split("\n")[0].trim();
    return firstLine.replace(/\s+/g, " ").trim();
  }

  function cleanEnglishExample(rawEx) {
    return String(rawEx || "")
      .replace(/\(=Dịch:[\s\S]*?\)/gi, "")
      .replace(/[\[\]]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  /* ========================================================================
     Playlist Construction
     ======================================================================== */
  function buildPlaylist(listKey, keepCurrentWord) {
    const prevWord = keepCurrentWord && state.playlist[state.currentIndex]
      ? state.playlist[state.currentIndex].word
      : null;

    let items = [];
    if (listKey === "temp") {
      const rawTemp = APP.loadTempPodcastQueue();
      let filteredTemp = rawTemp;
      if (
        state.tempSourceFilter === "toeic" ||
        state.tempSourceFilter === "software" ||
        state.tempSourceFilter === "starter"
      ) {
        filteredTemp = rawTemp.filter((x) => x.source === state.tempSourceFilter);
        if (filteredTemp.length === 0 && rawTemp.length > 0) {
          state.tempSourceFilter = "all";
          filteredTemp = rawTemp;
        }
      }
      items = filteredTemp.map((w, idx) => ({
        ...w,
        listTitle:
          w.sourceLabel ||
          (w.source === "software" ? "Software" : w.source === "starter" ? "Starter" : "TOEIC"),
        origIdx: idx
      }));
    } else if (listKey === "all") {
      items = APP.ALL_WORDS_FLAT.map((w, idx) => ({ ...w, origIdx: idx }));
    } else {
      const list = APP.getListByNumber(listKey);
      items = list.words.map((w, idx) => ({
        ...w,
        listNumber: list.number,
        listTitle: list.title,
        origIdx: idx
      }));
    }

    if (state.settings.shuffled) {
      items = items.slice();
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
      }
    }

    state.playlist = items;
    if (prevWord) {
      const foundIdx = items.findIndex((x) => x.word === prevWord);
      state.currentIndex = foundIdx >= 0 ? foundIdx : 0;
    } else {
      state.currentIndex = 0;
    }
  }

  function getActiveListLabel() {
    if (state.listKey === "temp") return `Danh sách nghe tạm (${state.playlist.length} từ)`;
    if (state.listKey === "all") return `Tất cả 23 List (${state.playlist.length} từ)`;
    const list = APP.getListByNumber(state.listKey);
    return `${list.title} (${list.wordCount} từ)`;
  }

  function syncUrl() {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("list", state.listKey);
      window.history.replaceState({}, "", url.pathname + url.search);
    } catch (_) {
      /* ignore */
    }
  }

  /* ========================================================================
     Wake Lock & Media Session (Hands-free Mobile / Lockscreen Support)
     ======================================================================== */
  async function acquireWakeLock() {
    try {
      if ("wakeLock" in navigator && !wakeLockSentinel) {
        wakeLockSentinel = await navigator.wakeLock.request("screen");
        wakeLockSentinel.addEventListener("release", () => {
          wakeLockSentinel = null;
        });
      }
    } catch (_) {
      /* ignore if unsupported or denied */
    }
  }

  async function releaseWakeLock() {
    try {
      if (wakeLockSentinel) {
        await wakeLockSentinel.release();
        wakeLockSentinel = null;
      }
    } catch (_) {
      wakeLockSentinel = null;
    }
  }

  function updateMediaSession() {
    if (!("mediaSession" in navigator)) return;
    const item = state.playlist[state.currentIndex];
    if (!item) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `${item.word} ${item.phonetic || ""}`.trim(),
        artist: cleanVietnameseMeaning(item.meaning),
        album: `BT TOEIC Podcast • ${item.listTitle || ""}`
      });
      navigator.mediaSession.playbackState = state.isPlaying ? "playing" : "paused";
      navigator.mediaSession.setActionHandler("play", () => startPlayback());
      navigator.mediaSession.setActionHandler("pause", () => pausePlayback());
      navigator.mediaSession.setActionHandler("previoustrack", () => jumpRelative(-1, true));
      navigator.mediaSession.setActionHandler("nexttrack", () => jumpRelative(1, true));
    } catch (_) {
      /* ignore */
    }
  }

  /* ========================================================================
     Sleep Timer
     ======================================================================== */
  function formatCountdown(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}:${sec < 10 ? "0" : ""}${sec}`;
  }

  function setSleepTimer(minutes) {
    if (sleepIntervalId) {
      clearInterval(sleepIntervalId);
      sleepIntervalId = null;
    }
    state.sleepMinutes = minutes;
    if (!minutes) {
      state.sleepEndAt = 0;
      state.sleepCountdownText = "";
      updateSleepBadgeUi();
      return;
    }
    state.sleepEndAt = Date.now() + minutes * 60 * 1000;
    state.sleepCountdownText = formatCountdown(state.sleepEndAt - Date.now());
    updateSleepBadgeUi();
    sleepIntervalId = setInterval(() => {
      const rem = state.sleepEndAt - Date.now();
      if (rem <= 0) {
        clearInterval(sleepIntervalId);
        sleepIntervalId = null;
        state.sleepMinutes = 0;
        state.sleepEndAt = 0;
        state.sleepCountdownText = "";
        pausePlayback("Hết giờ hẹn tắt — đã tạm dừng");
        APP.showToast("Hết giờ hẹn ngủ! Đã tạm dừng Podcast.");
        renderAll();
        return;
      }
      state.sleepCountdownText = formatCountdown(rem);
      updateSleepBadgeUi();
    }, 1000);
  }

  function updateSleepBadgeUi() {
    const badge = document.getElementById("podcastSleepBadge");
    if (!badge) return;
    if (state.sleepCountdownText) {
      badge.hidden = false;
      badge.textContent = `Tự tắt sau ${state.sleepCountdownText}`;
    } else {
      badge.hidden = true;
    }
  }

  /* ========================================================================
     Core Podcast Playback Engine (Step Sequencer)
     ======================================================================== */
  function clearTimersAndSpeech() {
    if (stepTimerId !== null) {
      clearTimeout(stepTimerId);
      stepTimerId = null;
    }
    if (watchdogTimerId !== null) {
      clearTimeout(watchdogTimerId);
      watchdogTimerId = null;
    }
    activeUtterance = null;
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {
        /* ignore */
      }
    }
  }

  function buildStepsForTerm(term) {
    const steps = [];
    const cfg = state.settings;
    const pauseMs = Math.round((Number(cfg.pauseSec) || 1.5) * 1000);
    const repeatCount = Math.min(Math.max(parseInt(cfg.repeatCount, 10) || 2, 1), 3);

    for (let r = 1; r <= repeatCount; r++) {
      let lang = "en-US";
      let accentLabel = "US";
      if (cfg.accent === "en-GB") {
        lang = "en-GB";
        accentLabel = "UK";
      } else if (cfg.accent === "both") {
        lang = r % 2 === 1 ? "en-US" : "en-GB";
        accentLabel = r % 2 === 1 ? "US" : "UK";
      }
      steps.push({
        type: "speak",
        text: term.word,
        lang,
        rate: cfg.rate,
        label: `Đang đọc từ (${accentLabel} • lần ${r}/${repeatCount})`
      });
      if (r < repeatCount) {
        steps.push({
          type: "pause",
          ms: Math.max(650, Math.round(pauseMs * 0.6)),
          label: "Nghỉ ngắn…"
        });
      }
    }

    if (cfg.speakMeaning) {
      const viMeaning = cleanVietnameseMeaning(term.meaning);
      if (viMeaning) {
        steps.push({
          type: "pause",
          ms: pauseMs,
          label: `Nghỉ ${cfg.pauseSec}s (thử nhớ nghĩa)…`
        });
        steps.push({
          type: "speak",
          text: viMeaning,
          lang: "vi-VN",
          rate: Math.min(1.05, Math.max(0.88, cfg.rate)),
          label: "Đang đọc nghĩa tiếng Việt"
        });
      }
    }

    if (cfg.speakExample && term.examples && term.examples.length > 0) {
      const exText = cleanEnglishExample(term.examples[0]);
      if (exText) {
        steps.push({
          type: "pause",
          ms: Math.max(700, Math.round(pauseMs * 0.7)),
          label: "Chuẩn bị câu ví dụ…"
        });
        steps.push({
          type: "speak",
          text: exText,
          lang: cfg.accent === "en-GB" ? "en-GB" : "en-US",
          rate: cfg.rate,
          label: "Đang đọc câu ví dụ"
        });
      }
    }

    steps.push({
      type: "pause",
      ms: pauseMs,
      label: "Chuyển từ tiếp theo…"
    });

    return steps;
  }

  function speakStep(step, sessionId, onDone) {
    if (sessionId !== playSessionId || !state.isPlaying) return;
    if (!("speechSynthesis" in window)) {
      pausePlayback("Trình duyệt không hỗ trợ đọc giọng nói");
      APP.showToast("Trình duyệt này không hỗ trợ phát âm tự động.");
      return;
    }

    // If Vietnamese voice is unavailable, skip Vietnamese utterance cleanly instead of reading Vietnamese in English accent
    if (step.lang === "vi-VN" && !pickVoice("vi-VN")) {
      state.phaseText = "Đọc nghĩa (máy chưa cài giọng vi-VN — hiển thị chữ)";
      updateNowPlayingUi();
      stepTimerId = setTimeout(() => {
        if (sessionId === playSessionId && state.isPlaying) onDone();
      }, Math.max(1200, Math.round(state.settings.pauseSec * 1000)));
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(step.text);
      utter.lang = step.lang;
      utter.rate = step.rate || 0.92;
      const voice = pickVoice(step.lang);
      if (voice) utter.voice = voice;

      let completed = false;
      const finish = () => {
        if (completed) return;
        completed = true;
        if (watchdogTimerId !== null) {
          clearTimeout(watchdogTimerId);
          watchdogTimerId = null;
        }
        if (sessionId === playSessionId && state.isPlaying) onDone();
      };

      utter.onend = finish;
      utter.onerror = finish;

      // Safety watchdog in case browser speechSynthesis drops onend
      const estMs = Math.min(18000, Math.max(4500, step.text.length * 140));
      watchdogTimerId = setTimeout(finish, estMs);

      activeUtterance = utter;
      window.speechSynthesis.speak(utter);
    } catch (_) {
      onDone();
    }
  }

  function playCurrentWord() {
    if (!state.playlist.length) return;
    clearTimersAndSpeech();
    const sessionId = ++playSessionId;
    const term = state.playlist[state.currentIndex];
    const steps = buildStepsForTerm(term);
    let stepIdx = 0;

    updateNowPlayingUi();
    updateQueueActiveRow();
    updateMediaSession();

    function runNextStep() {
      if (sessionId !== playSessionId || !state.isPlaying) return;
      if (stepIdx >= steps.length) {
        advanceAfterWord(sessionId);
        return;
      }
      const step = steps[stepIdx++];
      state.phaseText = step.label;
      updatePhaseBadgeOnly();

      if (step.type === "pause") {
        stepTimerId = setTimeout(runNextStep, step.ms);
      } else {
        speakStep(step, sessionId, runNextStep);
      }
    }

    runNextStep();
  }

  function advanceAfterWord(sessionId) {
    if (sessionId !== playSessionId || !state.isPlaying) return;
    const mode = state.settings.repeatMode;

    if (mode === "one") {
      playCurrentWord();
      return;
    }

    if (state.currentIndex < state.playlist.length - 1) {
      state.currentIndex++;
      playCurrentWord();
      return;
    }

    if (mode === "list") {
      state.currentIndex = 0;
      playCurrentWord();
      return;
    }

    // "once" mode reached the end
    pausePlayback("Đã phát hết danh sách");
    APP.showToast("Đã phát xong toàn bộ danh sách từ vựng!");
  }

  function startPlayback() {
    if (!("speechSynthesis" in window)) {
      APP.showToast("Trình duyệt không hỗ trợ phát âm tự động");
      return;
    }
    if (!state.playlist.length) return;
    state.isPlaying = true;
    acquireWakeLock();
    playCurrentWord();
  }

  function pausePlayback(reasonText) {
    state.isPlaying = false;
    playSessionId++;
    clearTimersAndSpeech();
    releaseWakeLock();
    state.phaseText = reasonText || "Đang tạm dừng";
    updateNowPlayingUi();
    updateQueueActiveRow();
    updateMediaSession();
  }

  function togglePlayback() {
    if (state.isPlaying) pausePlayback("Đang tạm dừng");
    else startPlayback();
  }

  function jumpToIndex(idx, autoPlay) {
    if (!state.playlist.length) return;
    const clamped = ((idx % state.playlist.length) + state.playlist.length) % state.playlist.length;
    state.currentIndex = clamped;
    if (autoPlay || state.isPlaying) {
      state.isPlaying = true;
      acquireWakeLock();
      playCurrentWord();
    } else {
      state.phaseText = "Sẵn sàng phát";
      updateNowPlayingUi();
      updateQueueActiveRow();
      updateMediaSession();
    }
  }

  function jumpRelative(delta, forcePlay) {
    jumpToIndex(state.currentIndex + delta, forcePlay || state.isPlaying);
  }

  /* ========================================================================
     Rendering
     ======================================================================== */
  const ICONS_PLAYER = {
    play: `<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><polygon points="7 4 20 12 7 20 7 4"></polygon></svg>`,
    pause: `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><rect x="6" y="4" width="4.5" height="16" rx="1.2"></rect><rect x="13.5" y="4" width="4.5" height="16" rx="1.2"></rect></svg>`,
    prev: `<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor"><rect x="4" y="5" width="2.5" height="14" rx="1"></rect><polygon points="19 5 9 12 19 19 19 5"></polygon></svg>`,
    next: `<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor"><rect x="17.5" y="5" width="2.5" height="14" rx="1"></rect><polygon points="5 5 15 12 5 19 5 5"></polygon></svg>`,
    repeat: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>`,
    headphones: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"></path><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"></path></svg>`
  };

  function renderSidebar() {
    const tempCount = APP.loadTempPodcastQueue().length;
    const tempItem = `
      <button type="button" class="learncourse-sidebar-item podcast-sidebar-temp${state.listKey === "temp" ? " is-active" : ""}" data-select-list="temp">
        <span>Nghe tạm thời</span>
        <span class="podcast-side-count">${tempCount}</span>
      </button>
    `;
    const allItem = `
      <button type="button" class="learncourse-sidebar-item${state.listKey === "all" ? " is-active" : ""}" data-select-list="all">
        <span>Tất cả 23 List (Radio)</span>
        <span class="podcast-side-count">${APP.ALL_WORDS_FLAT.length}</span>
      </button>
    `;
    const listItems = APP.VOCAB_LISTS.map(
      (list) => `
        <button type="button" class="learncourse-sidebar-item${state.listKey === String(list.number) ? " is-active" : ""}" data-select-list="${list.number}">
          <span>${APP.escapeHtml(list.title)}</span>
          <span class="podcast-side-count">${list.wordCount}</span>
        </button>
      `
    ).join("");

    podcastSidebarList.innerHTML = tempItem + allItem + listItems;
  }

  function renderBreadcrumb() {
    const label = getActiveListLabel();
    document.title = `Podcast ${label} - BT TOEIC`;
    breadcrumbNav.innerHTML = `
      <a href="index.html" class="breadcrumb-link">${APP.escapeHtml(APP.DATA.course.title)}</a>
      <span class="breadcrumb-sep" aria-hidden="true">${APP.ICONS.caretRight}</span>
      <a href="index.html" class="breadcrumb-link">Từ vựng TOEIC</a>
      <span class="breadcrumb-sep" aria-hidden="true">${APP.ICONS.caretRight}</span>
      <span class="breadcrumb-current">Nghe thụ động • ${APP.escapeHtml(label)}</span>
    `;
    if (openFlashcardsLink) {
      if (state.listKey === "temp") {
        const cur = state.playlist[state.currentIndex];
        if (cur && cur.source === "software") {
          openFlashcardsLink.href = cur.topicId ? `software-vocab.html?topic=${encodeURIComponent(cur.topicId)}` : "software-vocab.html";
          openFlashcardsLink.textContent = "Mở Từ vựng Software →";
        } else if (cur && cur.source === "starter") {
          openFlashcardsLink.href = cur.topicId ? `starter.html?topic=${encodeURIComponent(cur.topicId)}` : "starter.html";
          openFlashcardsLink.textContent = "Mở Starter →";
        } else {
          openFlashcardsLink.href = `flashcards.html?list=${(cur && cur.listNumber) || 1}`;
          openFlashcardsLink.textContent = "Mở Flashcards →";
        }
      } else {
        const listNum = state.listKey === "all" ? 1 : Number(state.listKey);
        openFlashcardsLink.href = `flashcards.html?list=${listNum}`;
        openFlashcardsLink.textContent = "Mở Flashcards →";
      }
    }
  }

  function renderHeroCardHtml() {
    const term = state.playlist[state.currentIndex];
    if (!term) {
      if (state.listKey === "temp") {
        return `
          <section class="podcast-hero-card podcast-empty-card" id="podcastHeroCard">
            <div class="podcast-empty-icon" aria-hidden="true">${ICONS_PLAYER.headphones}</div>
            <h1 class="podcast-empty-title">Danh sách nghe tạm đang trống</h1>
            <p class="podcast-empty-desc">
              Bạn có thể bấm nút <strong>+ Nghe tạm</strong> ở từng từ trong <strong>Từ vựng TOEIC</strong>, <strong>Từ vựng Software</strong> hoặc ngay trong danh sách phát của các List bên trái để gom những từ đang học vào đây và chỉ nghe đúng các từ đó.
            </p>
            <div class="podcast-empty-actions">
              <a href="flashcards.html?list=1" class="btn btn-primary">Chọn từ vựng TOEIC</a>
              <a href="software-vocab.html" class="btn btn-outline">Chọn từ vựng Software</a>
            </div>
          </section>
        `;
      }
      return "";
    }
    const firstEx = term.examples && term.examples.length > 0 ? term.examples[0] : "";
    const repeatLabels = {
      list: "Lặp danh sách",
      one: "Lặp 1 từ",
      once: "Phát 1 lần"
    };

    return `
      <section class="podcast-hero-card" id="podcastHeroCard">
        <div class="podcast-hero-top">
          <span class="podcast-playlist-badge">
            ${ICONS_PLAYER.headphones}
            <span>${APP.escapeHtml(getActiveListLabel())}</span>
          </span>
          <span class="podcast-phase-pill${state.isPlaying ? " is-playing" : ""}" id="podcastPhasePill">
            <span class="podcast-eq${state.isPlaying ? " is-active" : ""}" aria-hidden="true"><span></span><span></span><span></span></span>
            <span id="podcastPhaseText">${APP.escapeHtml(state.phaseText)}</span>
          </span>
        </div>

        <div class="podcast-stage-body">
          <div class="podcast-stage-text">
            <div class="podcast-word-row">
              <h1 class="podcast-current-word">${APP.escapeHtml(term.word)}</h1>
              ${term.pos ? `<span class="podcast-current-pos">${APP.escapeHtml(term.pos)}</span>` : ""}
              ${term.phonetic ? `<span class="podcast-current-phonetic">${APP.escapeHtml(term.phonetic)}</span>` : ""}
            </div>
            <div class="podcast-current-meaning${state.settings.maskMeaning ? " is-masked" : ""}" title="${state.settings.maskMeaning ? "Di chuột hoặc chạm để xem nghĩa" : ""}">
              ${APP.escapeHtml(cleanVietnameseMeaning(term.meaning))}
            </div>
            ${
              firstEx
                ? `<div class="podcast-current-example">${APP.formatExampleHtml(firstEx)}</div>`
                : ""
            }
          </div>
          ${
            term.image
              ? `<div class="podcast-stage-thumb"><img src="${APP.escapeHtml(term.image)}" alt="${APP.escapeHtml(term.word)}" onerror="this.parentElement.style.display='none'" /></div>`
              : ""
          }
        </div>

        <div class="podcast-progress-section">
          <div class="podcast-progress-meta">
            <span>Từ <strong>${state.currentIndex + 1}</strong> / ${state.playlist.length}</span>
            <span>${term.listTitle ? APP.escapeHtml(term.listTitle) : ""}</span>
          </div>
          <input type="range" class="podcast-range" id="podcastScrubRange" min="0" max="${Math.max(0, state.playlist.length - 1)}" value="${state.currentIndex}" aria-label="Vị trí từ trong danh sách phát" />
        </div>

        <div class="podcast-controls-row">
          <button type="button" class="podcast-ctrl-btn${state.settings.shuffled ? " is-active" : ""}" id="podcastShuffleBtn" title="Phát ngẫu nhiên" aria-pressed="${state.settings.shuffled}">
            ${APP.ICONS.shuffle}
          </button>
          <button type="button" class="podcast-ctrl-btn" id="podcastPrevBtn" title="Từ trước (Phím ←)" aria-label="Từ trước">
            ${ICONS_PLAYER.prev}
          </button>
          <button type="button" class="podcast-play-btn${state.isPlaying ? " is-playing" : ""}" id="podcastPlayBtn" title="${state.isPlaying ? "Tạm dừng (Space)" : "Bắt đầu nghe thụ động (Space)"}" aria-label="${state.isPlaying ? "Tạm dừng" : "Phát"}">
            ${state.isPlaying ? ICONS_PLAYER.pause : ICONS_PLAYER.play}
          </button>
          <button type="button" class="podcast-ctrl-btn" id="podcastNextBtn" title="Từ tiếp theo (Phím →)" aria-label="Từ tiếp theo">
            ${ICONS_PLAYER.next}
          </button>
          <button type="button" class="podcast-ctrl-btn${state.settings.repeatMode !== "once" ? " is-active" : ""}" id="podcastRepeatBtn" title="Chế độ lặp: ${repeatLabels[state.settings.repeatMode]}">
            ${ICONS_PLAYER.repeat}${state.settings.repeatMode === "one" ? `<span style="font-size:10px; font-weight:800;">1</span>` : ""}
          </button>
        </div>
      </section>
    `;
  }

  function renderSettingsCardHtml() {
    const s = state.settings;
    return `
      <section class="contentblock podcast-settings-card" id="podcastSettingsCard">
        <div class="podcast-settings-header">
          <h2 class="podcast-settings-title">Cài đặt Podcast Nghe thụ động</h2>
          <span class="podcast-sleep-badge" id="podcastSleepBadge"${state.sleepCountdownText ? "" : " hidden"}>${
            state.sleepCountdownText ? `Tự tắt sau ${APP.escapeHtml(state.sleepCountdownText)}` : ""
          }</span>
        </div>

        <div class="podcast-settings-grid">
          <div class="podcast-setting-item">
            <span class="podcast-setting-label">Giọng đọc tiếng Anh</span>
            <div class="podcast-pill-row">
              <button type="button" class="pager-pill${s.accent === "en-US" ? " is-active" : ""}" data-p-set="accent" data-p-val="en-US">Anh - Mỹ (US)</button>
              <button type="button" class="pager-pill${s.accent === "en-GB" ? " is-active" : ""}" data-p-set="accent" data-p-val="en-GB">Anh - Anh (UK)</button>
              <button type="button" class="pager-pill${s.accent === "both" ? " is-active" : ""}" data-p-set="accent" data-p-val="both">US &rarr; UK</button>
            </div>
          </div>

          <div class="podcast-setting-item">
            <span class="podcast-setting-label">Số lần lặp mỗi từ</span>
            <div class="podcast-pill-row">
              <button type="button" class="pager-pill${s.repeatCount === 1 ? " is-active" : ""}" data-p-set="repeatCount" data-p-val="1">1 lần</button>
              <button type="button" class="pager-pill${s.repeatCount === 2 ? " is-active" : ""}" data-p-set="repeatCount" data-p-val="2">2 lần</button>
              <button type="button" class="pager-pill${s.repeatCount === 3 ? " is-active" : ""}" data-p-set="repeatCount" data-p-val="3">3 lần</button>
            </div>
          </div>

          <div class="podcast-setting-item">
            <span class="podcast-setting-label">Tốc độ đọc</span>
            <div class="podcast-pill-row">
              <button type="button" class="pager-pill${s.rate === 0.75 ? " is-active" : ""}" data-p-set="rate" data-p-val="0.75">Chậm (0.75x)</button>
              <button type="button" class="pager-pill${s.rate === 0.92 ? " is-active" : ""}" data-p-set="rate" data-p-val="0.92">Vừa (0.92x)</button>
              <button type="button" class="pager-pill${s.rate === 1.12 ? " is-active" : ""}" data-p-set="rate" data-p-val="1.12">Nhanh (1.12x)</button>
            </div>
          </div>

          <div class="podcast-setting-item">
            <span class="podcast-setting-label">Nghỉ chuyển nhịp</span>
            <div class="podcast-pill-row">
              <button type="button" class="pager-pill${s.pauseSec === 1 ? " is-active" : ""}" data-p-set="pauseSec" data-p-val="1">1s</button>
              <button type="button" class="pager-pill${s.pauseSec === 1.5 ? " is-active" : ""}" data-p-set="pauseSec" data-p-val="1.5">1.5s</button>
              <button type="button" class="pager-pill${s.pauseSec === 2.5 ? " is-active" : ""}" data-p-set="pauseSec" data-p-val="2.5">2.5s</button>
            </div>
          </div>

          <div class="podcast-setting-item">
            <span class="podcast-setting-label">Nội dung đọc kèm</span>
            <div class="podcast-pill-row">
              <button type="button" class="pager-pill${s.speakMeaning ? " is-active" : ""}" data-p-toggle="speakMeaning">Nghĩa tiếng Việt</button>
              <button type="button" class="pager-pill${s.speakExample ? " is-active" : ""}" data-p-toggle="speakExample">Câu ví dụ</button>
              <button type="button" class="pager-pill${s.maskMeaning ? " is-active" : ""}" data-p-toggle="maskMeaning">Làm mờ nghĩa</button>
            </div>
          </div>

          <div class="podcast-setting-item">
            <span class="podcast-setting-label">Hẹn giờ tắt (Nghe trước khi ngủ)</span>
            <div class="podcast-pill-row">
              <button type="button" class="pager-pill${state.sleepMinutes === 0 ? " is-active" : ""}" data-p-sleep="0">Tắt</button>
              <button type="button" class="pager-pill${state.sleepMinutes === 5 ? " is-active" : ""}" data-p-sleep="5">5p</button>
              <button type="button" class="pager-pill${state.sleepMinutes === 10 ? " is-active" : ""}" data-p-sleep="10">10p</button>
              <button type="button" class="pager-pill${state.sleepMinutes === 15 ? " is-active" : ""}" data-p-sleep="15">15p</button>
              <button type="button" class="pager-pill${state.sleepMinutes === 30 ? " is-active" : ""}" data-p-sleep="30">30p</button>
            </div>
          </div>
        </div>

        ${
          s.speakMeaning && !state.hasViVoice
            ? `<div class="podcast-voice-note">Lưu ý: Trình duyệt hiện chưa phát hiện giọng đọc tiếng Việt (<code>vi-VN</code>) nên phần nghĩa sẽ hiển thị trên màn hình trong lúc nghỉ. Dùng Microsoft Edge hoặc cài gói giọng Vietnamese trên Windows/iOS/Android để nghe đọc nghĩa tiếng Việt tự nhiên hơn.</div>`
            : ""
        }
      </section>
    `;
  }

  function renderQueueItemsHtml() {
    if (state.playlist.length === 0) {
      return `<div class="empty-state" style="padding:20px 0;"><p>Chưa có từ nào trong danh sách phát này.</p></div>`;
    }

    const q = state.queueFilter.trim().toLowerCase();
    const filtered = state.playlist
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => {
        if (!q) return true;
        return (
          item.word.toLowerCase().includes(q) ||
          item.meaning.toLowerCase().includes(q) ||
          (item.phonetic || "").toLowerCase().includes(q)
        );
      });

    if (filtered.length === 0) {
      return `<div class="empty-state" style="padding:20px 0;"><p>Không tìm thấy từ khớp với "${APP.escapeHtml(state.queueFilter)}".</p></div>`;
    }

    const tempIdSet = state.listKey !== "temp" ? new Set(APP.loadTempPodcastQueue().map((x) => x.id)) : null;

    return filtered
      .map(({ item, idx }) => {
        const isCur = idx === state.currentIndex;
        let actionBtnHtml = "";
        if (state.listKey === "temp") {
          actionBtnHtml = `
            <button type="button" class="podcast-queue-action-btn is-remove" data-remove-temp-id="${APP.escapeHtml(item.id)}" title="Bỏ khỏi danh sách nghe tạm" aria-label="Bỏ ${APP.escapeHtml(item.word)} khỏi danh sách nghe tạm">&times;</button>
          `;
        } else {
          const itemTempId = APP.makeTempQueueId("toeic", item.listNumber || state.listKey, item.word);
          const inTemp = tempIdSet && tempIdSet.has(itemTempId);
          actionBtnHtml = `
            <button type="button" class="podcast-queue-action-btn${inTemp ? " is-added" : ""}" data-toggle-temp-idx="${idx}" title="${inTemp ? "Bỏ khỏi danh sách nghe tạm" : "Thêm vào danh sách nghe tạm"}" aria-label="${inTemp ? "Bỏ khỏi nghe tạm" : "Thêm vào nghe tạm"}">${inTemp ? "&#10003;" : "+"}</button>
          `;
        }

        return `
          <div class="podcast-queue-item${isCur ? " is-current" : ""}">
            <button type="button" class="podcast-queue-main" data-jump-idx="${idx}">
              <span class="podcast-queue-num">
                ${
                  isCur && state.isPlaying
                    ? `<span class="podcast-eq is-active" aria-hidden="true"><span></span><span></span><span></span></span>`
                    : idx + 1
                }
              </span>
              <span class="podcast-queue-info">
                <span class="podcast-queue-word-line">
                  <span class="podcast-queue-word">${APP.escapeHtml(item.word)}</span>
                  ${item.phonetic ? `<span class="podcast-queue-phonetic">${APP.escapeHtml(item.phonetic)}</span>` : ""}
                </span>
                <span class="podcast-queue-meaning">${APP.escapeHtml(cleanVietnameseMeaning(item.meaning))}</span>
              </span>
              ${
                state.listKey === "all" || state.listKey === "temp"
                  ? `<span class="podcast-queue-list-tag">${APP.escapeHtml(item.listTitle || "")}</span>`
                  : ""
              }
            </button>
            ${actionBtnHtml}
          </div>
        `;
      })
      .join("");
  }

  function updatePhaseBadgeOnly() {
    const pill = document.getElementById("podcastPhasePill");
    const txt = document.getElementById("podcastPhaseText");
    if (pill) pill.classList.toggle("is-playing", state.isPlaying);
    if (txt) txt.textContent = state.phaseText;
  }

  function updateNowPlayingUi() {
    const existing = document.getElementById("podcastHeroCard");
    if (!existing) {
      renderAll();
      return;
    }
    const wrapper = document.createElement("div");
    wrapper.innerHTML = renderHeroCardHtml().trim();
    existing.replaceWith(wrapper.firstElementChild);
  }

  function renderSettingsSectionOnly() {
    const existing = document.getElementById("podcastSettingsCard");
    if (!existing) return;
    const wrapper = document.createElement("div");
    wrapper.innerHTML = renderSettingsCardHtml().trim();
    existing.replaceWith(wrapper.firstElementChild);
  }

  function updateQueueActiveRow() {
    const listEl = document.getElementById("podcastQueueList");
    if (!listEl) return;
    listEl.innerHTML = renderQueueItemsHtml();
    const activeRow = listEl.querySelector(".podcast-queue-item.is-current");
    if (activeRow) {
      activeRow.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }

  function renderTempToolbarHtml() {
    if (state.listKey !== "temp") return "";
    const rawTemp = APP.loadTempPodcastQueue();
    if (!rawTemp.length) return "";
    const toeicCount = rawTemp.filter((x) => x.source === "toeic").length;
    const swCount = rawTemp.filter((x) => x.source === "software").length;
    const starterCount = rawTemp.filter((x) => x.source === "starter").length;
    const activeSources = [toeicCount > 0, swCount > 0, starterCount > 0].filter(Boolean).length;
    const filterPills =
      activeSources > 1
        ? `
          <div class="podcast-pill-row">
            <button type="button" class="pager-pill${state.tempSourceFilter === "all" ? " is-active" : ""}" data-temp-source="all">Tất cả (${rawTemp.length})</button>
            ${toeicCount > 0 ? `<button type="button" class="pager-pill${state.tempSourceFilter === "toeic" ? " is-active" : ""}" data-temp-source="toeic">TOEIC (${toeicCount})</button>` : ""}
            ${swCount > 0 ? `<button type="button" class="pager-pill${state.tempSourceFilter === "software" ? " is-active" : ""}" data-temp-source="software">Software (${swCount})</button>` : ""}
            ${starterCount > 0 ? `<button type="button" class="pager-pill${state.tempSourceFilter === "starter" ? " is-active" : ""}" data-temp-source="starter">Starter (${starterCount})</button>` : ""}
          </div>
        `
        : `<span style="font-size:12.5px; color:var(--color-text-secondary);">Chỉ phát đúng ${state.playlist.length} mục trong danh sách nghe tạm</span>`;

    return `
      <div class="podcast-temp-toolbar">
        ${filterPills}
        <button type="button" class="podcast-clear-temp-btn" id="podcastClearTempBtn">Xóa tất cả</button>
      </div>
    `;
  }

  function renderMain() {
    mainContentMount.innerHTML = `
      ${renderHeroCardHtml()}
      ${renderSettingsCardHtml()}

      <section class="contentblock podcast-queue-card">
        <div class="podcast-queue-header">
          <h2 class="podcast-settings-title">Danh sách phát (${state.playlist.length} từ)</h2>
          <input type="text" class="termlist-filter-input" id="podcastQueueSearch" placeholder="Tìm nhanh từ trong danh sách..." value="${APP.escapeHtml(state.queueFilter)}" />
        </div>
        ${renderTempToolbarHtml()}
        <div class="podcast-queue-list" id="podcastQueueList">
          ${renderQueueItemsHtml()}
        </div>
      </section>
    `;

    const searchInput = document.getElementById("podcastQueueSearch");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        state.queueFilter = e.target.value;
        const listEl = document.getElementById("podcastQueueList");
        if (listEl) listEl.innerHTML = renderQueueItemsHtml();
      });
    }
  }

  function renderAll() {
    renderSidebar();
    renderBreadcrumb();
    renderMain();
  }

  /* ========================================================================
     Event Delegation
     ======================================================================== */
  podcastSidebarList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-select-list]");
    if (!btn) return;
    const nextKey = btn.dataset.selectList;
    if (nextKey === state.listKey) return;
    const wasPlaying = state.isPlaying;
    pausePlayback("Sẵn sàng phát");
    state.listKey = nextKey;
    state.queueFilter = "";
    buildPlaylist(state.listKey, false);
    syncUrl();
    renderAll();
    const wrapper = document.getElementById("learnCourseWrapper");
    if (wrapper) wrapper.classList.remove("is-mobile-open");
    if (wasPlaying) startPlayback();
  });

  mainContentMount.addEventListener("click", (e) => {
    if (e.target.closest("#podcastPlayBtn")) {
      togglePlayback();
      return;
    }
    if (e.target.closest("#podcastPrevBtn")) {
      jumpRelative(-1, false);
      return;
    }
    if (e.target.closest("#podcastNextBtn")) {
      jumpRelative(1, false);
      return;
    }
    if (e.target.closest("#podcastShuffleBtn")) {
      state.settings.shuffled = !state.settings.shuffled;
      saveSettings();
      const wasPlaying = state.isPlaying;
      if (wasPlaying) pausePlayback("Đang xáo trộn…");
      buildPlaylist(state.listKey, true);
      renderMain();
      APP.showToast(state.settings.shuffled ? "Đã bật phát ngẫu nhiên" : "Đã về thứ tự gốc");
      if (wasPlaying) startPlayback();
      return;
    }
    if (e.target.closest("#podcastRepeatBtn")) {
      const order = ["list", "one", "once"];
      const next = order[(order.indexOf(state.settings.repeatMode) + 1) % order.length];
      state.settings.repeatMode = next;
      saveSettings();
      const names = { list: "Lặp toàn bộ danh sách", one: "Lặp lại 1 từ hiện tại", once: "Phát 1 lần rồi dừng" };
      APP.showToast(`Chế độ lặp: ${names[next]}`);
      updateNowPlayingUi();
      return;
    }

    const setBtn = e.target.closest("[data-p-set]");
    if (setBtn) {
      const key = setBtn.dataset.pSet;
      const rawVal = setBtn.dataset.pVal;
      state.settings[key] = key === "accent" ? rawVal : Number(rawVal);
      saveSettings();
      renderSettingsSectionOnly();
      if (state.isPlaying) playCurrentWord();
      return;
    }

    const toggleBtn = e.target.closest("[data-p-toggle]");
    if (toggleBtn) {
      const key = toggleBtn.dataset.pToggle;
      state.settings[key] = !state.settings[key];
      saveSettings();
      renderSettingsSectionOnly();
      if (key === "maskMeaning") updateNowPlayingUi();
      return;
    }

    const sleepBtn = e.target.closest("[data-p-sleep]");
    if (sleepBtn) {
      const mins = parseInt(sleepBtn.dataset.pSleep, 10) || 0;
      setSleepTimer(mins);
      renderSettingsSectionOnly();
      APP.showToast(mins > 0 ? `Hẹn tự tắt sau ${mins} phút` : "Đã tắt hẹn giờ ngủ");
      return;
    }

    const tempSourceBtn = e.target.closest("[data-temp-source]");
    if (tempSourceBtn) {
      const nextSrc = tempSourceBtn.dataset.tempSource;
      if (nextSrc !== state.tempSourceFilter) {
        const wasPlaying = state.isPlaying;
        if (wasPlaying) pausePlayback("Đang lọc danh sách…");
        state.tempSourceFilter = nextSrc;
        buildPlaylist("temp", false);
        renderAll();
        if (wasPlaying && state.playlist.length) startPlayback();
      }
      return;
    }

    if (e.target.closest("#podcastClearTempBtn")) {
      const scope = state.tempSourceFilter === "all" ? null : state.tempSourceFilter;
      pausePlayback("Danh sách nghe tạm đã được xóa");
      APP.clearTempPodcastQueue(scope);
      state.tempSourceFilter = "all";
      buildPlaylist("temp", false);
      renderAll();
      APP.showToast("Đã xóa danh sách nghe tạm!");
      return;
    }

    const removeTempBtn = e.target.closest("[data-remove-temp-id]");
    if (removeTempBtn) {
      e.stopPropagation();
      const targetId = removeTempBtn.dataset.removeTempId;
      const wasPlaying = state.isPlaying;
      const curItem = state.playlist[state.currentIndex];
      const removedCurrent = curItem && curItem.id === targetId;
      if (removedCurrent && wasPlaying) pausePlayback("Đang cập nhật danh sách…");
      const prevIdx = state.currentIndex;
      APP.removeTempPodcastItem(targetId);
      buildPlaylist("temp", !removedCurrent);
      if (removedCurrent) {
        state.currentIndex = Math.min(prevIdx, Math.max(0, state.playlist.length - 1));
      }
      renderAll();
      APP.showToast(`Đã bỏ từ khỏi danh sách nghe tạm (${state.playlist.length} từ)`);
      if (wasPlaying && removedCurrent && state.playlist.length > 0) {
        startPlayback();
      }
      return;
    }

    const toggleTempBtn = e.target.closest("[data-toggle-temp-idx]");
    if (toggleTempBtn) {
      e.stopPropagation();
      const idx = parseInt(toggleTempBtn.dataset.toggleTempIdx, 10);
      const item = !isNaN(idx) ? state.playlist[idx] : null;
      if (!item) return;
      const tempId = APP.makeTempQueueId("toeic", item.listNumber || state.listKey, item.word);
      const res = APP.toggleTempPodcastItem({
        id: tempId,
        source: "toeic",
        sourceLabel: item.listTitle || `List ${item.listNumber || state.listKey}`,
        listNumber: item.listNumber || Number(state.listKey) || 1,
        word: item.word,
        pos: item.pos,
        phonetic: item.phonetic,
        meaning: item.meaning,
        examples: item.examples,
        image: item.image
      });
      renderSidebar();
      const listEl = document.getElementById("podcastQueueList");
      if (listEl) listEl.innerHTML = renderQueueItemsHtml();
      APP.showToast(
        res.added
          ? `Đã thêm "${item.word}" vào Nghe tạm (${res.count} từ)`
          : `Đã bỏ "${item.word}" khỏi Nghe tạm (${res.count} từ)`
      );
      return;
    }

    const queueRow = e.target.closest("[data-jump-idx]");
    if (queueRow) {
      const idx = parseInt(queueRow.dataset.jumpIdx, 10);
      if (!isNaN(idx)) jumpToIndex(idx, true);
    }
  });

  mainContentMount.addEventListener("input", (e) => {
    if (e.target && e.target.id === "podcastScrubRange") {
      const idx = parseInt(e.target.value, 10);
      if (!isNaN(idx)) jumpToIndex(idx, state.isPlaying);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (
      document.activeElement &&
      ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)
    ) {
      return;
    }
    if (e.code === "Space") {
      e.preventDefault();
      togglePlayback();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      jumpRelative(1, false);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      jumpRelative(-1, false);
    }
  });

  window.addEventListener("focus", () => {
    renderSidebar();
    if (state.listKey === "temp" && !state.isPlaying) {
      buildPlaylist("temp", true);
      renderBreadcrumb();
      renderMain();
    }
  });

  window.addEventListener("pagehide", () => pausePlayback("Đã dừng"));
  window.addEventListener("beforeunload", () => pausePlayback("Đã dừng"));

  /* Bootstrap */
  buildPlaylist(state.listKey, false);
  renderAll();
})();
