/* toeic-tong-hop.html — Combined TOEIC Vocabulary from User's 2 PDFs (UK/US, Loop, Mic Check, 3D Flip, Mini Podcast & Temp Queue) */
(function () {
  "use strict";

  const APP = window.BT_TOEIC_APP;
  const TTH_DATA = window.BT_TOEIC_TONG_HOP_DATA;
  const BOOKS = TTH_DATA.books;
  const SECTIONS = TTH_DATA.sections;

  const COMPLETED_KEY = "bt_toeic_tong_hop_completed_v1";
  const RATE_STORAGE_KEY = "bt_toeic_speech_rate_v1";
  const DELAY_STORAGE_KEY = "bt_toeic_loop_delay_v1";
  const PRONUN_LANG_STORAGE_KEY = "bt_toeic_pronun_lang_v1";

  const LOOP_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>`;
  const PAUSE_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect></svg>`;
  const MIC_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>`;
  const STOP_REC_ICON = `<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2.5"></rect></svg>`;
  const TEMP_ADD_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`;
  const TEMP_ADDED_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
  const HEADPHONES_ICON = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6"></path><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"></path></svg>`;

  function loadCompleted() {
    try {
      const arr = JSON.parse(localStorage.getItem(COMPLETED_KEY) || "[]");
      if (Array.isArray(arr)) return new Set(arr);
    } catch (_) {}
    return new Set();
  }

  function saveCompleted(set) {
    try {
      localStorage.setItem(COMPLETED_KEY, JSON.stringify([...set]));
    } catch (_) {}
  }

  function loadSpeechRate() {
    try {
      const r = parseFloat(localStorage.getItem(RATE_STORAGE_KEY));
      if (r === 0.72 || r === 0.95) return r;
    } catch (_) {}
    return 0.95;
  }

  function loadLoopDelay() {
    try {
      const d = parseInt(localStorage.getItem(DELAY_STORAGE_KEY), 10);
      if (d === 1 || d === 2 || d === 3) return d;
    } catch (_) {}
    return 2;
  }

  function loadPronunLang() {
    try {
      const l = localStorage.getItem(PRONUN_LANG_STORAGE_KEY);
      if (l === "en-US" || l === "en-GB") return l;
    } catch (_) {}
    return "en-US";
  }

  const requestedId = APP.getQueryParam("section", SECTIONS[0].id);
  let activeSection = SECTIONS.find((s) => s.id === requestedId) || SECTIONS[0];

  let viewMode = "list"; // "list" | "flip"
  let termFilterQuery = "";
  let pageFilter = "1";
  const PAGE_SIZE = 25;
  let isShuffled = false;
  let shuffledOrder = [];
  let speechRate = loadSpeechRate();
  let loopDelaySec = loadLoopDelay();
  let pronunLang = loadPronunLang();

  /* 3D Flip state */
  let flipIndex = 0;
  let isFlipped = false;
  const flipKnown = new Set();
  const flipAgain = new Set();

  /* Loop state */
  let loopingKey = null;
  let loopSessionId = 0;
  let loopTimerId = null;

  /* Mini Podcast state */
  let podcastPlaying = false;
  let podcastIndex = 0;
  let podcastSessionId = 0;
  let podcastTimerId = null;
  let podcastWatchdogId = null;
  let podcastStatusText = "";

  /* Mic Pronunciation Check state */
  const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  let recordingKey = null;
  let activeRecognition = null;
  let recordingTimeoutId = null;
  const pronunStateMap = new Map();

  /* DOM Refs */
  const tthSidebarList = document.getElementById("tthSidebarList");
  const breadcrumbNav = document.getElementById("breadcrumbNav");
  const prevSectionLink = document.getElementById("prevSectionLink");
  const nextSectionLink = document.getElementById("nextSectionLink");
  const mainContentMount = document.getElementById("mainContentMount");
  const mainScrollArea = document.getElementById("mainScrollArea");
  const completeAndNextBtn = document.getElementById("completeAndNextBtn");

  APP.initSharedShell({
    onProgressReset: () => {
      saveCompleted(new Set());
      renderSidebar();
      renderMain();
    }
  });

  /* ========================================================================
     Pronunciation Scoring Helpers
     ======================================================================== */
  function cleanSpokenText(rawText) {
    return String(rawText || "")
      .replace(/\(=Dịch:[\s\S]*?\)/gi, "")
      .replace(/[\[\]]/g, "")
      .trim();
  }

  function cleanViMeaning(raw) {
    return String(raw || "").split("\n")[0].trim();
  }

  function normalizePronunText(raw) {
    return cleanSpokenText(raw)
      .toLowerCase()
      .replace(/[’'`]/g, "'")
      .replace(/[-–—/]/g, " ")
      .replace(/[^a-z0-9'\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    const m = a.length;
    const n = b.length;
    if (!m) return n;
    if (!n) return m;
    const prev = Array.from({ length: n + 1 }, (_, j) => j);
    const curr = new Array(n + 1);
    for (let i = 1; i <= m; i++) {
      curr[0] = i;
      for (let j = 1; j <= n; j++) {
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      for (let j = 0; j <= n; j++) prev[j] = curr[j];
    }
    return prev[n];
  }

  function charSim(a, b) {
    if (!a && !b) return 1;
    if (!a || !b) return 0;
    return Math.max(0, 1 - levenshtein(a, b) / Math.max(a.length, b.length));
  }

  function evaluatePronunciation(expectedRaw, alternatives) {
    const expectedClean = cleanSpokenText(expectedRaw);
    const expectedNorm = normalizePronunText(expectedClean);
    const expectedTokens = expectedNorm.split(" ").filter(Boolean);
    const alts = Array.isArray(alternatives) ? alternatives : [];

    let best = {
      score: 0,
      transcript: alts[0] ? String(alts[0].transcript || "").trim() : "",
      wordTokens: null
    };

    for (let idx = 0; idx < alts.length; idx++) {
      const rawT = String(alts[idx].transcript || "").trim();
      const conf = Number(alts[idx].confidence) || 0;
      const spokenNorm = normalizePronunText(rawT);
      if (!spokenNorm) continue;

      let score = 0;
      let wordTokens = null;

      if (expectedTokens.length <= 3) {
        if (spokenNorm === expectedNorm) {
          score = idx === 0 ? (conf > 0 ? Math.round(82 + Math.min(1, conf) * 18) : 96) : Math.max(82, 93 - idx * 3);
        } else if (spokenNorm.includes(expectedNorm)) {
          score = Math.round(78 + (expectedNorm.length / spokenNorm.length) * 14);
        } else {
          score = Math.round(charSim(expectedNorm, spokenNorm) * 92);
        }
      } else {
        const spokenTokens = spokenNorm.split(" ").filter(Boolean);
        const used = new Set();
        let sum = 0;
        const displayWords = expectedClean.split(/\s+/).filter(Boolean);
        wordTokens = displayWords.map((w) => {
          const nw = normalizePronunText(w);
          if (!nw) return { text: w, matched: true };
          let bestJ = -1;
          let bestS = 0;
          for (let j = 0; j < spokenTokens.length; j++) {
            if (used.has(j)) continue;
            const sVal = charSim(nw, spokenTokens[j]);
            if (sVal > bestS) {
              bestS = sVal;
              bestJ = j;
            }
          }
          const ok = bestS >= 0.72;
          if (bestJ >= 0 && ok) {
            used.add(bestJ);
            sum += bestS;
          } else {
            sum += bestS * 0.45;
          }
          return { text: w, matched: ok };
        });
        score = Math.round(Math.min(100, (sum / Math.max(1, expectedTokens.length)) * 100));
        if (spokenNorm === expectedNorm) score = conf > 0 ? Math.round(86 + Math.min(1, conf) * 14) : 98;
      }

      score = Math.max(0, Math.min(100, score));
      if (score > best.score || (score === best.score && idx === 0)) {
        best = { score, transcript: rawT, wordTokens };
      }
    }

    let level = "low";
    let verdict = "Chưa chính xác — Thử đọc lại nhé!";
    if (best.score >= 85) {
      level = "high";
      verdict = best.score >= 95 ? "Xuất sắc! Phát âm rất chuẩn" : "Chuẩn xác!";
    } else if (best.score >= 65) {
      level = "mid";
      verdict = "Khá tốt — Gần chuẩn rồi!";
    }
    return { ...best, level, verdict, expected: expectedClean };
  }

  /* ========================================================================
     Loop, Mini Podcast & Mic Engines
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

  function syncLoopButtons() {
    mainContentMount.querySelectorAll(".audio-loop-btn").forEach((btn) => {
      const isThis = loopingKey !== null && btn.dataset.loopKey === loopingKey;
      btn.classList.toggle("is-looping", isThis);
      btn.setAttribute("aria-pressed", String(isThis));
      btn.innerHTML = `${isThis ? PAUSE_ICON : LOOP_ICON}<span>${isThis ? "Tạm dừng" : "Lặp"}</span>`;
    });
  }

  function stopLoop(cancelSpeech) {
    loopSessionId++;
    if (loopTimerId !== null) {
      clearTimeout(loopTimerId);
      loopTimerId = null;
    }
    loopingKey = null;
    if (cancelSpeech && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    syncLoopButtons();
  }

  function startLoop(key, rawText) {
    if (!("speechSynthesis" in window)) {
      APP.showToast("Trình duyệt không hỗ trợ phát âm tự động");
      return;
    }
    const spoken = cleanSpokenText(rawText);
    if (!spoken) return;
    stopPodcast(false);
    stopPronunCheck(false);
    stopLoop(true);
    loopingKey = key;
    const mySession = loopSessionId;
    syncLoopButtons();

    function speakOnce() {
      if (mySession !== loopSessionId) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(spoken);
        u.lang = "en-US";
        u.rate = speechRate;
        const v = pickVoice("en-US");
        if (v) u.voice = v;
        let scheduled = false;
        const next = () => {
          if (scheduled || mySession !== loopSessionId) return;
          scheduled = true;
          loopTimerId = setTimeout(speakOnce, loopDelaySec * 1000);
        };
        u.onend = next;
        u.onerror = next;
        window.speechSynthesis.speak(u);
      } catch (_) {
        stopLoop(false);
      }
    }
    speakOnce();
  }

  function stopPodcast(cancelSpeech) {
    podcastPlaying = false;
    podcastSessionId++;
    if (podcastTimerId !== null) {
      clearTimeout(podcastTimerId);
      podcastTimerId = null;
    }
    if (podcastWatchdogId !== null) {
      clearTimeout(podcastWatchdogId);
      podcastWatchdogId = null;
    }
    podcastStatusText = "";
    if (cancelSpeech && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    updatePodcastBarUi();
  }

  function updatePodcastBarUi() {
    const bar = document.getElementById("tthPodcastBar");
    const btn = document.getElementById("tthPodcastToggleBtn");
    if (btn) {
      btn.innerHTML = podcastPlaying
        ? `${PAUSE_ICON}<span>Dừng Podcast</span>`
        : `${HEADPHONES_ICON}<span>Nghe thụ động phần này</span>`;
    }
    if (!bar) return;
    if (!podcastPlaying) {
      bar.hidden = true;
      return;
    }
    const words = getActiveWords();
    const cur = words[podcastIndex];
    bar.hidden = false;
    bar.innerHTML = `
      <div class="sw-podcast-left">
        <span class="pronun-rec-dot" style="background: var(--color-success);" aria-hidden="true"></span>
        <span>Đang phát (${podcastIndex + 1}/${words.length}): <strong>${cur ? APP.escapeHtml(cur.word) : ""}</strong> &bull; ${APP.escapeHtml(podcastStatusText)}</span>
      </div>
      <div class="sw-podcast-actions">
        <button type="button" class="pronun-mini-btn" id="tthPodcastPrevBtn">&larr; Trước</button>
        <button type="button" class="pronun-mini-btn" id="tthPodcastNextBtn">Sau &rarr;</button>
        <button type="button" class="pronun-mini-btn" id="tthPodcastStopBtn">Dừng</button>
      </div>
    `;
  }

  function speakUtterPromise(text, lang, rate, sessionId, onDone) {
    if (sessionId !== podcastSessionId || !podcastPlaying) return;
    if (lang === "vi-VN" && !pickVoice("vi-VN")) {
      podcastTimerId = setTimeout(() => {
        if (sessionId === podcastSessionId && podcastPlaying) onDone();
      }, 1300);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      u.rate = rate;
      const v = pickVoice(lang);
      if (v) u.voice = v;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        if (podcastWatchdogId !== null) {
          clearTimeout(podcastWatchdogId);
          podcastWatchdogId = null;
        }
        if (sessionId === podcastSessionId && podcastPlaying) onDone();
      };
      u.onend = finish;
      u.onerror = finish;
      podcastWatchdogId = setTimeout(finish, Math.min(12000, Math.max(4000, text.length * 140)));
      window.speechSynthesis.speak(u);
    } catch (_) {
      onDone();
    }
  }

  function playPodcastAt(idx) {
    const words = getActiveWords();
    if (!words.length) {
      stopPodcast(true);
      return;
    }
    podcastIndex = ((idx % words.length) + words.length) % words.length;
    const term = words[podcastIndex];
    const mySession = ++podcastSessionId;

    const steps = [
      { type: "speak", text: term.word, lang: "en-US", label: "Đọc tiếng Anh (US)" },
      { type: "pause", ms: 750, label: "Nghỉ ngắn…" },
      { type: "speak", text: term.word, lang: "en-GB", label: "Đọc tiếng Anh (UK)" },
      { type: "pause", ms: loopDelaySec * 1000, label: `Nghỉ ${loopDelaySec}s…` },
      { type: "speak", text: cleanViMeaning(term.meaning), lang: "vi-VN", label: "Nghĩa tiếng Việt" },
      { type: "pause", ms: loopDelaySec * 1000, label: "Chuyển từ tiếp theo…" }
    ];

    let sIdx = 0;
    function nextStep() {
      if (mySession !== podcastSessionId || !podcastPlaying) return;
      if (sIdx >= steps.length) {
        playPodcastAt(podcastIndex + 1);
        return;
      }
      const st = steps[sIdx++];
      podcastStatusText = st.label;
      updatePodcastBarUi();
      if (st.type === "pause") podcastTimerId = setTimeout(nextStep, st.ms);
      else speakUtterPromise(st.text, st.lang, speechRate, mySession, nextStep);
    }
    nextStep();
  }

  function startPodcast() {
    if (!("speechSynthesis" in window)) {
      APP.showToast("Trình duyệt không hỗ trợ phát âm tự động");
      return;
    }
    stopLoop(true);
    stopPronunCheck(false);
    podcastPlaying = true;
    playPodcastAt(podcastIndex);
  }

  /* Mic Pronunciation Check */
  function renderPronunPanelHtml(key) {
    const entry = pronunStateMap.get(key);
    if (!entry) return "";
    if (entry.status === "listening") {
      const preview = entry.targetText.length > 68 ? entry.targetText.slice(0, 68) + "…" : entry.targetText;
      return `
        <div class="pronun-panel is-listening">
          <div class="pronun-top-row" style="margin-bottom:4px;">
            <div class="pronun-status-left">
              <span class="pronun-rec-dot" aria-hidden="true"></span>
              <strong>Đang ghi âm (${pronunLang === "en-GB" ? "UK" : "US"})…</strong>
              <span>Hãy đọc: <em>"${APP.escapeHtml(preview)}"</em></span>
            </div>
            <div class="pronun-actions">
              <button type="button" class="pronun-mini-btn" data-pronun-stop="${APP.escapeHtml(key)}">Dừng</button>
            </div>
          </div>
          <div class="pronun-detail-line">${
            entry.interim
              ? `Đang nghe thấy: <strong>"${APP.escapeHtml(entry.interim)}"</strong>`
              : "Nói rõ vào micro — hệ thống tự chấm điểm ngay khi bạn dừng."
          }</div>
        </div>
      `;
    }
    if (entry.status === "error") {
      return `
        <div class="pronun-panel is-error">
          <div class="pronun-top-row" style="margin-bottom:4px;">
            <div class="pronun-status-left"><span class="pronun-verdict-badge">Không thể ghi âm</span></div>
            <div class="pronun-actions">
              <button type="button" class="pronun-mini-btn" data-pronun-retry="${APP.escapeHtml(key)}" data-pronun-text="${APP.escapeHtml(entry.targetText)}">Thử lại</button>
              <button type="button" class="pronun-mini-btn" data-pronun-close="${APP.escapeHtml(key)}">&times;</button>
            </div>
          </div>
          <div class="pronun-detail-line">${APP.escapeHtml(entry.error)}</div>
        </div>
      `;
    }
    if (entry.status === "result" && entry.result) {
      const r = entry.result;
      const breakdown =
        r.wordTokens && r.wordTokens.length > 0
          ? `<div class="pronun-detail-line" style="margin-top:4px;">Đối chiếu: ${r.wordTokens
              .map((t) => `<span class="${t.matched ? "pronun-word-match" : "pronun-word-miss"}">${APP.escapeHtml(t.text)}</span>`)
              .join(" ")}</div>`
          : "";
      return `
        <div class="pronun-panel is-${r.level}">
          <div class="pronun-top-row">
            <div class="pronun-status-left">
              <span class="pronun-verdict-badge">${APP.escapeHtml(r.verdict)}</span>
              <span class="pronun-score-value">${r.score}%</span>
            </div>
            <div class="pronun-actions">
              <button type="button" class="pronun-mini-btn" data-pronun-retry="${APP.escapeHtml(key)}" data-pronun-text="${APP.escapeHtml(entry.targetText)}">Đọc lại</button>
              <button type="button" class="pronun-mini-btn" data-pronun-close="${APP.escapeHtml(key)}">&times;</button>
            </div>
          </div>
          <div class="pronun-meter-wrap" role="progressbar" aria-valuenow="${r.score}" aria-valuemin="0" aria-valuemax="100">
            <div class="pronun-meter-track"><div class="pronun-meter-fill" style="width:${r.score}%;"></div></div>
          </div>
          <div class="pronun-detail-line">Bạn vừa đọc: <strong>"${APP.escapeHtml(r.transcript || "(không rõ)")}"</strong></div>
          ${breakdown}
        </div>
      `;
    }
    return "";
  }

  function syncPronunButtons() {
    mainContentMount.querySelectorAll(".audio-mic-btn").forEach((btn) => {
      const isThis = recordingKey !== null && btn.dataset.pronunKey === recordingKey;
      const isInline = btn.classList.contains("audio-mic-btn-inline");
      btn.classList.toggle("is-recording", isThis);
      btn.setAttribute("aria-pressed", String(isThis));
      btn.innerHTML = isInline
        ? isThis
          ? STOP_REC_ICON
          : MIC_ICON
        : `${isThis ? STOP_REC_ICON : MIC_ICON}<span>${isThis ? "Đang nghe..." : "Đọc"}</span>`;
    });
  }

  function updatePronunSlot(key) {
    for (const slot of mainContentMount.querySelectorAll(".pronun-panel-slot")) {
      if (slot.dataset.pronunPanel === key) {
        slot.innerHTML = renderPronunPanelHtml(key);
        break;
      }
    }
    syncPronunButtons();
  }

  function stopPronunCheck(keepExisting) {
    if (recordingTimeoutId !== null) {
      clearTimeout(recordingTimeoutId);
      recordingTimeoutId = null;
    }
    const prevKey = recordingKey;
    recordingKey = null;
    const rec = activeRecognition;
    activeRecognition = null;
    if (rec) {
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.stop();
      } catch (_) {}
    }
    if (prevKey && !keepExisting) {
      const cur = pronunStateMap.get(prevKey);
      if (cur && cur.status === "listening") pronunStateMap.delete(prevKey);
      updatePronunSlot(prevKey);
    } else {
      syncPronunButtons();
    }
  }

  function startPronunCheck(key, rawText) {
    const targetText = cleanSpokenText(rawText);
    if (!targetText) return;
    stopLoop(true);
    stopPodcast(true);
    if (!SpeechRecognitionCtor) {
      pronunStateMap.set(key, {
        status: "error",
        targetText,
        error: "Trình duyệt này chưa hỗ trợ nhận diện giọng nói. Hãy mở bằng Chrome hoặc Edge."
      });
      updatePronunSlot(key);
      return;
    }
    stopPronunCheck(false);
    recordingKey = key;
    pronunStateMap.set(key, { status: "listening", targetText, interim: "" });
    updatePronunSlot(key);

    let finalized = false;
    const rec = new SpeechRecognitionCtor();
    activeRecognition = rec;
    rec.lang = pronunLang;
    rec.interimResults = true;
    rec.maxAlternatives = 5;
    rec.continuous = false;

    recordingTimeoutId = setTimeout(() => {
      if (activeRecognition === rec && !finalized) {
        try {
          rec.stop();
        } catch (_) {}
      }
    }, targetText.split(/\s+/).length > 4 ? 14000 : 7500);

    rec.onresult = (ev) => {
      if (activeRecognition !== rec) return;
      const resList = ev.results[ev.results.length - 1];
      if (!resList) return;
      if (!resList.isFinal) {
        const cur = pronunStateMap.get(key);
        if (cur && cur.status === "listening") {
          cur.interim = resList[0] ? String(resList[0].transcript || "").trim() : "";
          updatePronunSlot(key);
        }
        return;
      }
      finalized = true;
      const alts = [];
      for (let i = 0; i < resList.length; i++) {
        alts.push({ transcript: resList[i].transcript, confidence: resList[i].confidence });
      }
      pronunStateMap.set(key, { status: "result", targetText, result: evaluatePronunciation(targetText, alts) });
      stopPronunCheck(true);
      updatePronunSlot(key);
    };

    rec.onerror = (ev) => {
      if (activeRecognition !== rec) return;
      finalized = true;
      const code = ev && ev.error ? ev.error : "";
      const msg =
        code === "not-allowed"
          ? "Chưa cấp quyền Micro — hãy bật quyền Micro trên trình duyệt."
          : code === "no-speech"
            ? "Chưa nghe thấy giọng nói — hãy thử bấm Đọc lại và nói rõ hơn nhé!"
            : "Không thể nhận diện giọng nói. Vui lòng thử lại!";
      pronunStateMap.set(key, { status: "error", targetText, error: msg });
      stopPronunCheck(true);
      updatePronunSlot(key);
    };

    rec.onend = () => {
      if (activeRecognition !== rec || finalized) return;
      const cur = pronunStateMap.get(key);
      if (cur && cur.status === "listening" && cur.interim) {
        pronunStateMap.set(key, {
          status: "result",
          targetText,
          result: evaluatePronunciation(targetText, [{ transcript: cur.interim, confidence: 0 }])
        });
      } else {
        pronunStateMap.set(key, { status: "error", targetText, error: "Chưa nghe thấy giọng nói — hãy bấm thử lại nhé!" });
      }
      stopPronunCheck(true);
      updatePronunSlot(key);
    };

    try {
      rec.start();
    } catch (_) {
      pronunStateMap.set(key, { status: "error", targetText, error: "Không khởi động được Micro." });
      stopPronunCheck(true);
      updatePronunSlot(key);
    }
  }

  /* ========================================================================
     Section Navigation & Rendering
     ======================================================================== */
  function getActiveWords() {
    let words =
      isShuffled && shuffledOrder.length === activeSection.words.length
        ? shuffledOrder.map((i) => activeSection.words[i])
        : activeSection.words;
    const q = termFilterQuery.trim().toLowerCase();
    if (q) {
      words = words.filter(
        (w) =>
          w.word.toLowerCase().includes(q) ||
          w.meaning.toLowerCase().includes(q) ||
          (w.phonetic || "").toLowerCase().includes(q)
      );
    }
    return words;
  }

  function syncTempQueueUi() {
    const queue = APP.loadTempPodcastQueue();
    const idSet = new Set(queue.map((x) => x.id));
    mainContentMount.querySelectorAll(".audio-temp-btn").forEach((btn) => {
      const inTemp = idSet.has(btn.dataset.tempId);
      btn.classList.toggle("is-in-temp", inTemp);
      btn.setAttribute("aria-pressed", String(inTemp));
      btn.title = inTemp ? "Bỏ khỏi danh sách nghe tạm" : "Thêm vào danh sách nghe thụ động tạm thời";
      btn.innerHTML = `${inTemp ? TEMP_ADDED_ICON : TEMP_ADD_ICON}<span>${inTemp ? "Đã thêm tạm" : "Nghe tạm"}</span>`;
    });
    const badge = document.getElementById("tthTempCountBadge");
    if (badge) badge.textContent = String(queue.length);
    const link = document.getElementById("tthTempPodcastLink");
    if (link) link.classList.toggle("has-items", queue.length > 0);
  }

  window.addEventListener("focus", syncTempQueueUi);

  function switchSection(sectionId) {
    const found = SECTIONS.find((s) => s.id === sectionId);
    if (!found) return;
    stopLoop(true);
    stopPodcast(true);
    stopPronunCheck(false);
    activeSection = found;
    termFilterQuery = "";
    pageFilter = "1";
    isShuffled = false;
    shuffledOrder = [];
    flipIndex = 0;
    isFlipped = false;
    flipKnown.clear();
    flipAgain.clear();
    podcastIndex = 0;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("section", activeSection.id);
      window.history.replaceState({}, "", url.pathname + url.search);
    } catch (_) {}
    renderAll();
    if (mainScrollArea) mainScrollArea.scrollTop = 0;
  }

  function renderSidebar() {
    const completedSet = loadCompleted();
    const totalWordsAll = SECTIONS.reduce((s, sec) => s + sec.words.length, 0);

    const groupsHtml = BOOKS.map((book, bIdx) => {
      const secs = SECTIONS.filter((s) => s.bookId === book.id);
      const secBtns = secs
        .map((sec, sIdx) => {
          const isActive = sec.id === activeSection.id;
          const isDone = completedSet.has(sec.id);
          return `
            <button type="button" class="sidebar-activity-item${isActive ? " is-active" : ""}" data-tth-section="${APP.escapeHtml(sec.id)}">
              <span class="learncourse-activity-icon${isDone ? " completed" : ""}" aria-hidden="true" style="font-size:10.5px; font-weight:700;">
                ${isDone ? APP.ICONS.check : sIdx + 1}
              </span>
              <span style="flex:1; min-width:0; line-height:1.35;">${APP.escapeHtml(sec.title)}</span>
              <span style="font-size:11px; opacity:0.75; flex-shrink:0;">${sec.words.length}</span>
            </button>
          `;
        })
        .join("");
      return `
        <div class="sidebar-section-heading${bIdx > 0 ? " has-divider" : ""}">${APP.escapeHtml(book.shortTitle)}</div>
        ${secBtns}
      `;
    }).join("");

    tthSidebarList.innerHTML = `
      <div style="padding: 6px 12px 10px; font-size: 12px; color: var(--color-text-secondary);">
        <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
          <span>Tổng hợp (${totalWordsAll} từ)</span>
          <strong>${completedSet.size}/${SECTIONS.length}</strong>
        </div>
        <div class="progress-track" style="height: 7px;">
          <div class="progress-bar" style="width:${Math.round((completedSet.size / SECTIONS.length) * 100)}%;"></div>
        </div>
      </div>
      ${groupsHtml}
    `;
  }

  function renderHeaderNav() {
    document.title = `${activeSection.title} - TOEIC tổng hợp - BT TOEIC`;
    breadcrumbNav.innerHTML = `
      <a href="index.html" class="breadcrumb-link">${APP.escapeHtml(APP.DATA.course.title)}</a>
      <span class="breadcrumb-sep" aria-hidden="true">${APP.ICONS.caretRight}</span>
      <span class="breadcrumb-link">TOEIC tổng hợp</span>
      <span class="breadcrumb-sep" aria-hidden="true">${APP.ICONS.caretRight}</span>
      <span class="breadcrumb-current">${APP.escapeHtml(activeSection.title)}</span>
    `;

    const idx = SECTIONS.findIndex((s) => s.id === activeSection.id);
    if (idx > 0) {
      prevSectionLink.href = `toeic-tong-hop.html?section=${encodeURIComponent(SECTIONS[idx - 1].id)}`;
      prevSectionLink.dataset.tthJump = SECTIONS[idx - 1].id;
      prevSectionLink.style.opacity = "1";
      prevSectionLink.style.pointerEvents = "auto";
    } else {
      prevSectionLink.removeAttribute("href");
      prevSectionLink.style.opacity = "0.4";
      prevSectionLink.style.pointerEvents = "none";
    }

    if (idx < SECTIONS.length - 1) {
      nextSectionLink.href = `toeic-tong-hop.html?section=${encodeURIComponent(SECTIONS[idx + 1].id)}`;
      nextSectionLink.dataset.tthJump = SECTIONS[idx + 1].id;
      nextSectionLink.style.opacity = "1";
      nextSectionLink.style.pointerEvents = "auto";
    } else {
      nextSectionLink.removeAttribute("href");
      nextSectionLink.style.opacity = "0.4";
      nextSectionLink.style.pointerEvents = "none";
    }
  }

  function renderTermCard(term, tempIdSet) {
    const wordKey = `tth:${activeSection.id}:${term.word}`;
    const isLoopingWord = loopingKey === wordKey;
    const isRecordingWord = recordingKey === wordKey;
    const tempId = APP.makeTempQueueId("toeic", activeSection.id, term.word);
    const isInTemp = tempIdSet.has(tempId);

    const examplesHtml =
      term.examples && term.examples.length > 0
        ? `
          <div class="termlist-section-label">Ví dụ:</div>
          <ul class="termlist-examples">
            ${term.examples
              .map((ex, exIdx) => {
                const exKey = `tthex:${activeSection.id}:${term.word}:${exIdx}`;
                const isLoopingEx = loopingKey === exKey;
                const isRecordingEx = recordingKey === exKey;
                return `
                <li>
                  <button type="button" class="audio-btn audio-btn-inline" data-speak="${APP.escapeHtml(ex)}" data-lang="en-US" title="Nghe câu ví dụ">
                    ${APP.ICONS.speaker}
                  </button>
                  <button type="button" class="audio-btn audio-loop-btn audio-loop-btn-inline${isLoopingEx ? " is-looping" : ""}" data-loop-key="${APP.escapeHtml(exKey)}" data-loop-text="${APP.escapeHtml(ex)}" aria-pressed="${isLoopingEx}">
                    ${isLoopingEx ? PAUSE_ICON : LOOP_ICON}<span>${isLoopingEx ? "Tạm dừng" : "Lặp"}</span>
                  </button>
                  <button type="button" class="audio-btn audio-mic-btn audio-mic-btn-inline${isRecordingEx ? " is-recording" : ""}" data-pronun-key="${APP.escapeHtml(exKey)}" data-pronun-text="${APP.escapeHtml(ex)}" title="Kiểm tra phát âm câu ví dụ" aria-pressed="${isRecordingEx}">
                    ${isRecordingEx ? STOP_REC_ICON : MIC_ICON}
                  </button>
                  <span>${APP.formatExampleHtml(ex)}</span>
                  <div class="pronun-panel-slot pronun-panel-slot-inline" data-pronun-panel="${APP.escapeHtml(exKey)}">${renderPronunPanelHtml(exKey)}</div>
                </li>
              `;
              })
              .join("")}
          </ul>
        `
        : "";

    return `
      <article class="termlist-item contentblock">
        <div class="termlist-item-body">
          <div class="termlist-item-text">
            <h2 class="termlist-heading">
              <span>${APP.escapeHtml(term.word)}</span>
              ${term.pos ? `<span class="termlist-pos">${APP.escapeHtml(term.pos)}</span>` : ""}
              ${term.phonetic ? `<span class="termlist-phonetic">${APP.escapeHtml(term.phonetic)}</span>` : ""}
              <button type="button" class="audio-btn" data-speak="${APP.escapeHtml(term.word)}" data-lang="en-GB" title="Phát âm UK">
                ${APP.ICONS.speaker}<span>UK</span>
              </button>
              <button type="button" class="audio-btn" data-speak="${APP.escapeHtml(term.word)}" data-lang="en-US" title="Phát âm US">
                ${APP.ICONS.speaker}<span>US</span>
              </button>
              <button type="button" class="audio-btn audio-loop-btn${isLoopingWord ? " is-looping" : ""}" data-loop-key="${APP.escapeHtml(wordKey)}" data-loop-text="${APP.escapeHtml(term.word)}" aria-pressed="${isLoopingWord}">
                ${isLoopingWord ? PAUSE_ICON : LOOP_ICON}<span>${isLoopingWord ? "Tạm dừng" : "Lặp"}</span>
              </button>
              <button type="button" class="audio-btn audio-mic-btn${isRecordingWord ? " is-recording" : ""}" data-pronun-key="${APP.escapeHtml(wordKey)}" data-pronun-text="${APP.escapeHtml(term.word)}" title="Ghi âm kiểm tra phát âm" aria-pressed="${isRecordingWord}">
                ${isRecordingWord ? STOP_REC_ICON : MIC_ICON}<span>${isRecordingWord ? "Đang nghe..." : "Đọc"}</span>
              </button>
              <button type="button" class="audio-btn audio-temp-btn${isInTemp ? " is-in-temp" : ""}" data-temp-id="${APP.escapeHtml(tempId)}" data-temp-word="${APP.escapeHtml(term.word)}" title="${isInTemp ? "Bỏ khỏi danh sách nghe tạm" : "Thêm vào danh sách nghe thụ động tạm thời"}" aria-pressed="${isInTemp}">
                ${isInTemp ? TEMP_ADDED_ICON : TEMP_ADD_ICON}<span>${isInTemp ? "Đã thêm tạm" : "Nghe tạm"}</span>
              </button>
            </h2>
            <div class="pronun-panel-slot" data-pronun-panel="${APP.escapeHtml(wordKey)}">${renderPronunPanelHtml(wordKey)}</div>
            <div class="termlist-section-label">Định nghĩa:</div>
            <div class="termlist-meaning">${APP.escapeHtml(term.meaning)}</div>
            ${examplesHtml}
          </div>
        </div>
      </article>
    `;
  }

  function renderFlipModeHtml() {
    const words = activeSection.words;
    if (!words.length) return "";
    if (flipIndex >= words.length) flipIndex = 0;
    if (flipIndex < 0) flipIndex = words.length - 1;
    const term = words[flipIndex];
    const firstEx = term.examples && term.examples.length > 0 ? term.examples[0] : "";
    const flipTempId = APP.makeTempQueueId("toeic", activeSection.id, term.word);
    const flipInTemp = APP.isInTempPodcastQueue(flipTempId);

    return `
      <div class="review-header" style="margin-top:8px;">
        <button type="button" class="btn btn-outline" id="tthBackToListBtn" style="height:38px;">&larr; Quay lại danh sách từ</button>
        <div class="review-stats">
          <span>Thẻ <strong>${flipIndex + 1} / ${words.length}</strong></span>
          <span class="review-stat-pill known">Đã nhớ: ${flipKnown.size}</span>
          <span class="review-stat-pill again">Cần ôn: ${flipAgain.size}</span>
        </div>
      </div>

      <div class="flashcard-stage">
        <div class="flashcard-3d${isFlipped ? " is-flipped" : ""}" id="tthFlashcard3d" tabindex="0" role="button" aria-label="Lật thẻ flashcard">
          <div class="flashcard-face flashcard-front">
            <div class="fc-front-word">${APP.escapeHtml(term.word)}</div>
            <div class="fc-front-meta">${APP.escapeHtml(term.pos || "")} ${APP.escapeHtml(term.phonetic || "")}</div>
            <div class="fc-audio-row">
              <button type="button" class="audio-btn" data-speak="${APP.escapeHtml(term.word)}" data-lang="en-GB">${APP.ICONS.speaker}<span>UK</span></button>
              <button type="button" class="audio-btn" data-speak="${APP.escapeHtml(term.word)}" data-lang="en-US">${APP.ICONS.speaker}<span>US</span></button>
              <button type="button" class="audio-btn audio-temp-btn${flipInTemp ? " is-in-temp" : ""}" data-temp-id="${APP.escapeHtml(flipTempId)}" data-temp-word="${APP.escapeHtml(term.word)}" aria-pressed="${flipInTemp}">
                ${flipInTemp ? TEMP_ADDED_ICON : TEMP_ADD_ICON}<span>${flipInTemp ? "Đã thêm tạm" : "Nghe tạm"}</span>
              </button>
            </div>
            <div class="fc-flip-hint">Nhấn vào thẻ hoặc phím Space để lật mặt sau</div>
          </div>

          <div class="flashcard-face flashcard-back">
            <div style="width:100%;">
              <h2 class="termlist-heading" style="margin-bottom:8px;">
                <span>${APP.escapeHtml(term.word)}</span>
                <span class="termlist-pos">${APP.escapeHtml(term.pos || "")}</span>
                <span class="termlist-phonetic">${APP.escapeHtml(term.phonetic || "")}</span>
              </h2>
              <div class="termlist-section-label">Định nghĩa:</div>
              <div class="termlist-meaning">${APP.escapeHtml(term.meaning)}</div>
              ${
                firstEx
                  ? `<div class="termlist-section-label">Ví dụ:</div><div style="font-size:14px; line-height:1.55;">${APP.formatExampleHtml(firstEx)}</div>`
                  : ""
              }
            </div>
          </div>
        </div>
      </div>

      <div class="review-controls">
        <button type="button" class="btn btn-outline" id="tthFcPrevBtn">&larr; Thẻ trước</button>
        <div class="review-controls-group">
          <button type="button" class="btn btn-outline" id="tthFcAgainBtn">Cần ôn lại</button>
          <button type="button" class="btn btn-success" id="tthFcKnownBtn">Đã nhớ &check;</button>
        </div>
        <button type="button" class="btn btn-primary" id="tthFcNextBtn">Thẻ tiếp theo &rarr;</button>
      </div>
    `;
  }

  function renderMain() {
    const completedSet = loadCompleted();
    const isDone = completedSet.has(activeSection.id);
    const book = BOOKS.find((b) => b.id === activeSection.bookId) || BOOKS[0];
    const filteredWords = getActiveWords();
    const totalPages = Math.max(1, Math.ceil(filteredWords.length / PAGE_SIZE));
    const hasPaging = !termFilterQuery.trim() && filteredWords.length > PAGE_SIZE;

    let visibleWords = filteredWords;
    if (hasPaging && pageFilter !== "all") {
      const pNum = Math.min(Math.max(parseInt(pageFilter, 10) || 1, 1), totalPages);
      visibleWords = filteredWords.slice((pNum - 1) * PAGE_SIZE, pNum * PAGE_SIZE);
    }

    const pagerPillsHtml = hasPaging
      ? `
        <div class="termlist-pager" role="group" aria-label="Phân trang từ vựng">
          ${Array.from({ length: totalPages }, (_, i) => {
            const p = String(i + 1);
            const start = i * PAGE_SIZE + 1;
            const end = Math.min((i + 1) * PAGE_SIZE, filteredWords.length);
            return `<button type="button" class="pager-pill${pageFilter === p ? " is-active" : ""}" data-tth-page="${p}">Trang ${p} (${start}–${end})</button>`;
          }).join("")}
          <button type="button" class="pager-pill${pageFilter === "all" ? " is-active" : ""}" data-tth-page="all">Tất cả (${filteredWords.length})</button>
        </div>
      `
      : "";

    const tempQueue = APP.loadTempPodcastQueue();
    const tempIdSet = new Set(tempQueue.map((x) => x.id));

    const bodyHtml =
      viewMode === "flip"
        ? renderFlipModeHtml()
        : `
          <div class="flashcard-toolbar">
            <button type="button" class="shuffle-link-btn" id="toggleShuffleBtn">
              ${APP.ICONS.shuffle}
              <span>${isShuffled ? "Đang xem ngẫu nhiên (Bấm để về thứ tự gốc)" : "Xem ngẫu nhiên"}</span>
            </button>

            <input
              type="text"
              class="termlist-filter-input"
              id="termFilterInput"
              placeholder="Lọc nhanh từ trong ${APP.escapeHtml(activeSection.title)}..."
              value="${APP.escapeHtml(termFilterQuery)}"
            />
          </div>

          <div class="audio-settings-bar" role="group" aria-label="Cài đặt phát âm và lặp lại">
            <div class="audio-setting-group">
              <span class="audio-setting-label">Tốc độ đọc:</span>
              <div class="audio-pill-group">
                <button type="button" class="pager-pill${speechRate === 0.72 ? " is-active" : ""}" data-rate="0.72">Chậm</button>
                <button type="button" class="pager-pill${speechRate === 0.95 ? " is-active" : ""}" data-rate="0.95">Vừa</button>
              </div>
            </div>
            <div class="audio-setting-group">
              <span class="audio-setting-label">Nghỉ lặp:</span>
              <div class="audio-pill-group">
                <button type="button" class="pager-pill${loopDelaySec === 1 ? " is-active" : ""}" data-delay="1">1s</button>
                <button type="button" class="pager-pill${loopDelaySec === 2 ? " is-active" : ""}" data-delay="2">2s</button>
                <button type="button" class="pager-pill${loopDelaySec === 3 ? " is-active" : ""}" data-delay="3">3s</button>
              </div>
            </div>
            <div class="audio-setting-group">
              <span class="audio-setting-label">Giọng chấm:</span>
              <div class="audio-pill-group">
                <button type="button" class="pager-pill${pronunLang === "en-US" ? " is-active" : ""}" data-pronun-lang="en-US">US</button>
                <button type="button" class="pager-pill${pronunLang === "en-GB" ? " is-active" : ""}" data-pronun-lang="en-GB">UK</button>
              </div>
            </div>
          </div>

          <div class="termlist-meta-row">
            <div class="termlist-count">Phần này có <strong>${activeSection.words.length}</strong> từ${termFilterQuery.trim() ? ` (đang hiện ${filteredWords.length} từ khớp)` : ""}</div>
            ${pagerPillsHtml}
          </div>

          <section aria-label="Danh sách từ vựng ${APP.escapeHtml(activeSection.title)}">
            ${
              visibleWords.length > 0
                ? visibleWords.map((term) => renderTermCard(term, tempIdSet)).join("")
                : `<div class="contentblock empty-state"><h3>Không tìm thấy từ vựng</h3><p>Không có từ nào khớp với "${APP.escapeHtml(termFilterQuery.trim())}".</p></div>`
            }
          </section>

          ${hasPaging ? `<div class="termlist-meta-row" style="justify-content:center; margin-top: 8px;">${pagerPillsHtml}</div>` : ""}
        `;

    mainContentMount.innerHTML = `
      <div class="contentblock sw-topic-banner" style="margin-top: 16px;">
        <div class="sw-topic-banner-top">
          <span class="sw-priority-pill">${APP.escapeHtml(book.title)}</span>
          ${isDone ? `<span class="activity-status-pill">&#10003; Đã học xong phần này</span>` : ""}
        </div>
        <h1 class="learncourse-heading-xl" style="font-size: 1.45rem; margin-bottom: 6px;">${APP.escapeHtml(activeSection.title)}</h1>
        <p class="sw-topic-why">${APP.escapeHtml(book.description)}</p>
        <div class="flashcard-play-wrap" style="padding-top: 12px; margin-bottom: 0;">
          <button type="button" class="btn btn-sky" id="tthToggleFlipBtn">
            ${viewMode === "flip" ? "Xem danh sách từ vựng" : "Luyện lật thẻ 3D"}
          </button>
          <button type="button" class="btn btn-podcast-launch" id="tthPodcastToggleBtn">
            ${HEADPHONES_ICON}
            <span>Nghe thụ động phần này</span>
          </button>
          <a href="podcast.html?list=temp" class="btn btn-temp-podcast${tempQueue.length > 0 ? " has-items" : ""}" id="tthTempPodcastLink" title="Mở danh sách nghe thụ động tạm thời">
            ${HEADPHONES_ICON}
            <span>Nghe tạm</span>
            <span class="temp-count-badge" id="tthTempCountBadge">${tempQueue.length}</span>
          </a>
        </div>
        <div class="sw-podcast-bar" id="tthPodcastBar" hidden></div>
      </div>

      ${bodyHtml}
    `;

    updatePodcastBarUi();

    const filterInput = document.getElementById("termFilterInput");
    if (filterInput) {
      filterInput.addEventListener("input", (e) => {
        termFilterQuery = e.target.value;
        const pos = e.target.selectionStart;
        renderMain();
        const refreshed = document.getElementById("termFilterInput");
        if (refreshed) {
          refreshed.focus();
          if (typeof pos === "number") refreshed.setSelectionRange(pos, pos);
        }
      });
    }
  }

  function renderAll() {
    renderSidebar();
    renderHeaderNav();
    renderMain();
  }

  /* ========================================================================
     Event Delegation
     ======================================================================== */
  tthSidebarList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tth-section]");
    if (!btn) return;
    switchSection(btn.dataset.tthSection);
    const wrapper = document.getElementById("learnCourseWrapper");
    if (wrapper) wrapper.classList.remove("is-mobile-open");
  });

  [prevSectionLink, nextSectionLink].forEach((link) => {
    link.addEventListener("click", (e) => {
      if (link.dataset.tthJump) {
        e.preventDefault();
        switchSection(link.dataset.tthJump);
      }
    });
  });

  mainContentMount.addEventListener("click", (e) => {
    if (e.target.closest("#tthToggleFlipBtn")) {
      viewMode = viewMode === "flip" ? "list" : "flip";
      renderMain();
      return;
    }
    if (e.target.closest("#tthBackToListBtn")) {
      viewMode = "list";
      renderMain();
      return;
    }
    const pagePill = e.target.closest("[data-tth-page]");
    if (pagePill) {
      pageFilter = pagePill.dataset.tthPage;
      renderMain();
      if (mainScrollArea) mainScrollArea.scrollTop = 0;
      return;
    }
    if (e.target.closest("#tthPodcastToggleBtn")) {
      if (podcastPlaying) stopPodcast(true);
      else startPodcast();
      return;
    }
    if (e.target.closest("#tthPodcastStopBtn")) {
      stopPodcast(true);
      return;
    }
    if (e.target.closest("#tthPodcastPrevBtn")) {
      if (podcastPlaying) playPodcastAt(podcastIndex - 1);
      return;
    }
    if (e.target.closest("#tthPodcastNextBtn")) {
      if (podcastPlaying) playPodcastAt(podcastIndex + 1);
      return;
    }
    if (e.target.closest("#toggleShuffleBtn")) {
      isShuffled = !isShuffled;
      if (isShuffled) {
        const arr = activeSection.words.map((_, i) => i);
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        shuffledOrder = arr;
      } else {
        shuffledOrder = [];
      }
      renderMain();
      return;
    }

    /* 3D Flip */
    const card3d = e.target.closest("#tthFlashcard3d");
    if (card3d && !e.target.closest(".audio-btn")) {
      isFlipped = !isFlipped;
      card3d.classList.toggle("is-flipped", isFlipped);
      return;
    }
    if (e.target.closest("#tthFcPrevBtn")) {
      flipIndex = (flipIndex - 1 + activeSection.words.length) % activeSection.words.length;
      isFlipped = false;
      renderMain();
      return;
    }
    if (e.target.closest("#tthFcNextBtn")) {
      flipIndex = (flipIndex + 1) % activeSection.words.length;
      isFlipped = false;
      renderMain();
      return;
    }
    if (e.target.closest("#tthFcKnownBtn")) {
      const w = activeSection.words[flipIndex].word;
      flipAgain.delete(w);
      flipKnown.add(w);
      flipIndex = (flipIndex + 1) % activeSection.words.length;
      isFlipped = false;
      renderMain();
      return;
    }
    if (e.target.closest("#tthFcAgainBtn")) {
      const w = activeSection.words[flipIndex].word;
      flipKnown.delete(w);
      flipAgain.add(w);
      flipIndex = (flipIndex + 1) % activeSection.words.length;
      isFlipped = false;
      renderMain();
      return;
    }

    /* Audio settings */
    const rateBtn = e.target.closest("[data-rate]");
    if (rateBtn) {
      const r = parseFloat(rateBtn.dataset.rate);
      if (r === 0.72 || r === 0.95) {
        speechRate = r;
        try {
          localStorage.setItem(RATE_STORAGE_KEY, String(r));
        } catch (_) {}
        mainContentMount.querySelectorAll("[data-rate]").forEach((b) => {
          b.classList.toggle("is-active", parseFloat(b.dataset.rate) === speechRate);
        });
        APP.showToast(speechRate === 0.72 ? "Tốc độ đọc: Chậm" : "Tốc độ đọc: Vừa");
      }
      return;
    }

    const delayBtn = e.target.closest("[data-delay]");
    if (delayBtn) {
      const d = parseInt(delayBtn.dataset.delay, 10);
      if (d === 1 || d === 2 || d === 3) {
        loopDelaySec = d;
        try {
          localStorage.setItem(DELAY_STORAGE_KEY, String(d));
        } catch (_) {}
        mainContentMount.querySelectorAll("[data-delay]").forEach((b) => {
          b.classList.toggle("is-active", parseInt(b.dataset.delay, 10) === loopDelaySec);
        });
        APP.showToast(`Nghỉ lặp: ${d}s`);
      }
      return;
    }

    const langBtn = e.target.closest("[data-pronun-lang]");
    if (langBtn) {
      const l = langBtn.dataset.pronunLang;
      if (l === "en-US" || l === "en-GB") {
        pronunLang = l;
        try {
          localStorage.setItem(PRONUN_LANG_STORAGE_KEY, l);
        } catch (_) {}
        mainContentMount.querySelectorAll("[data-pronun-lang]").forEach((b) => {
          b.classList.toggle("is-active", b.dataset.pronunLang === pronunLang);
        });
        APP.showToast(l === "en-GB" ? "Giọng chấm: Anh - Anh (UK)" : "Giọng chấm: Anh - Mỹ (US)");
      }
      return;
    }

    /* Mic Pronunciation Check */
    const micBtn = e.target.closest(".audio-mic-btn");
    if (micBtn) {
      e.stopPropagation();
      const key = micBtn.dataset.pronunKey;
      if (recordingKey === key) stopPronunCheck(false);
      else startPronunCheck(key, micBtn.dataset.pronunText);
      return;
    }
    const stopBtn = e.target.closest("[data-pronun-stop]");
    if (stopBtn) {
      stopPronunCheck(false);
      return;
    }
    const retryBtn = e.target.closest("[data-pronun-retry]");
    if (retryBtn) {
      startPronunCheck(retryBtn.dataset.pronunRetry, retryBtn.dataset.pronunText);
      return;
    }
    const closeBtn = e.target.closest("[data-pronun-close]");
    if (closeBtn) {
      const key = closeBtn.dataset.pronunClose;
      if (recordingKey === key) stopPronunCheck(false);
      pronunStateMap.delete(key);
      updatePronunSlot(key);
      return;
    }

    /* Loop button */
    const loopBtn = e.target.closest(".audio-loop-btn");
    if (loopBtn) {
      e.stopPropagation();
      const key = loopBtn.dataset.loopKey;
      if (loopingKey === key) stopLoop(true);
      else startLoop(key, loopBtn.dataset.loopText);
      return;
    }

    /* Temp Listening Queue button */
    const tempBtn = e.target.closest(".audio-temp-btn");
    if (tempBtn) {
      e.stopPropagation();
      const targetWord = tempBtn.dataset.tempWord;
      const term = activeSection.words.find((w) => w.word === targetWord);
      if (!term) return;
      const tempId = APP.makeTempQueueId("toeic", activeSection.id, term.word);
      const res = APP.toggleTempPodcastItem({
        id: tempId,
        source: "toeic",
        sourceLabel: `TOEIC tổng hợp • ${activeSection.title}`,
        word: term.word,
        pos: term.pos || "",
        phonetic: term.phonetic || "",
        meaning: term.meaning || "",
        examples: term.examples || [],
        image: ""
      });
      syncTempQueueUi();
      APP.showToast(
        res.added
          ? `Đã thêm "${term.word}" vào Nghe tạm (${res.count} từ)`
          : `Đã bỏ "${term.word}" khỏi Nghe tạm (${res.count} từ)`
      );
      return;
    }

    if (e.target.closest("[data-speak]")) {
      stopPronunCheck(false);
      stopPodcast(false);
      if (loopingKey !== null) stopLoop(false);
    }
  });

  completeAndNextBtn.addEventListener("click", () => {
    const set = loadCompleted();
    set.add(activeSection.id);
    saveCompleted(set);
    const idx = SECTIONS.findIndex((s) => s.id === activeSection.id);
    if (idx < SECTIONS.length - 1) {
      APP.showToast(`Hoàn thành ${activeSection.title}!`);
      switchSection(SECTIONS[idx + 1].id);
    } else {
      APP.showToast("Chúc mừng! Bạn đã hoàn thành toàn bộ TOEIC tổng hợp!");
      renderSidebar();
      renderMain();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (viewMode !== "flip") return;
    if (document.activeElement && ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
    if (e.code === "Space") {
      e.preventDefault();
      isFlipped = !isFlipped;
      const card = document.getElementById("tthFlashcard3d");
      if (card) card.classList.toggle("is-flipped", isFlipped);
    } else if (e.key === "ArrowRight") {
      flipIndex = (flipIndex + 1) % activeSection.words.length;
      isFlipped = false;
      renderMain();
    } else if (e.key === "ArrowLeft") {
      flipIndex = (flipIndex - 1 + activeSection.words.length) % activeSection.words.length;
      isFlipped = false;
      renderMain();
    }
  });

  window.addEventListener("pagehide", () => {
    stopLoop(true);
    stopPodcast(true);
    stopPronunCheck(false);
  });
  window.addEventListener("beforeunload", () => {
    stopLoop(true);
    stopPodcast(true);
    stopPronunCheck(false);
  });

  renderAll();
})();
