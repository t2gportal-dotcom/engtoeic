/* daily-routine.html — 20-Minute Daily Remote English Routine & Streak Tracker backed by data/daily-routine.json */
(function () {
  "use strict";

  const APP = window.BT_TOEIC_APP;
  const JSON_DB = window.BT_TOEIC_JSON_DB;
  const IS_ADMIN = Boolean(window.BT_TOEIC_AUTH && window.BT_TOEIC_AUTH.isAdmin && window.BT_TOEIC_AUTH.isAdmin());
  const SW_TOPICS = (window.BT_TOEIC_SW_VOCAB_DATA && window.BT_TOEIC_SW_VOCAB_DATA.topics) || [];
  const SP_PROMPTS = (window.BT_TOEIC_SPEAKING_DATA && window.BT_TOEIC_SPEAKING_DATA.prompts) || [];
  const BATCH_SIZE = 20;

  const RATE_STORAGE_KEY = "bt_toeic_speech_rate_v1";
  const DELAY_STORAGE_KEY = "bt_toeic_loop_delay_v1";
  const PRONUN_LANG_STORAGE_KEY = "bt_toeic_pronun_lang_v1";

  const LOOP_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>`;
  const PAUSE_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect></svg>`;
  const MIC_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>`;
  const STOP_REC_ICON = `<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2.5"></rect></svg>`;
  const TEMP_ADD_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`;
  const TEMP_ADDED_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
  const HEADPHONES_ICON = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"></path><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"></path></svg>`;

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

  function normalizeDb(raw) {
    const obj = raw && typeof raw === "object" ? raw : {};
    const completedDates = Array.isArray(obj.completedDates)
      ? [...new Set(obj.completedDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d))))].sort()
      : [];
    const dailyChecks = obj.dailyChecks && typeof obj.dailyChecks === "object" ? obj.dailyChecks : {};
    const customTasks = Array.isArray(obj.customTasks)
      ? obj.customTasks
          .filter((t) => t && t.title)
          .map((t) => ({
            id: String(t.id || `ct_${Date.now().toString(36)}`),
            title: String(t.title).trim(),
            minutes: Math.max(1, parseInt(t.minutes, 10) || 5)
          }))
      : [];
    const topicIdx = Math.min(Math.max(parseInt(obj.currentSwTopicIndex, 10) || 0, 0), Math.max(0, SW_TOPICS.length - 1));
    const maxOffset = SW_TOPICS[topicIdx] ? Math.max(0, SW_TOPICS[topicIdx].words.length - 1) : 0;
    const rawOffset = Math.max(0, parseInt(obj.currentSwWordOffset, 10) || 0);
    return {
      version: 1,
      updatedAt: obj.updatedAt || new Date().toISOString(),
      targetMinutes: [60, 90, 120].includes(Number(obj.targetMinutes)) ? Number(obj.targetMinutes) : 60,
      currentSwTopicIndex: topicIdx,
      currentSwWordOffset: Math.min(rawOffset, maxOffset),
      swAllCompleted: Boolean(obj.swAllCompleted),
      completedDates,
      dailyChecks,
      customTasks,
      starredWords: Array.isArray(obj.starredWords) ? obj.starredWords : []
    };
  }

  const store = JSON_DB.createStore({
    name: "daily-routine",
    localKey: "bt_toeic_db_daily-routine_v1",
    normalize: normalizeDb
  });

  /* Focus Timer & Stage 1 Collapsible Vocab Audio state */
  let timerTotalSec = 60 * 60;
  let timerRemSec = 60 * 60;
  let timerRunning = false;
  let timerInterval = null;
  let phrasebookPreview = [];

  let vocabExpanded = false; // Collapsed by default!
  const _now = new Date();
  let calYear = _now.getFullYear();
  let calMonth = _now.getMonth(); // 0-indexed (0 = Jan, 11 = Dec)
  let speechRate = loadSpeechRate();
  let loopDelaySec = loadLoopDelay();
  let pronunLang = loadPronunLang();

  let loopingKey = null;
  let loopSessionId = 0;
  let loopTimerId = null;

  let podcastPlaying = false;
  let podcastIndex = 0;
  let podcastSessionId = 0;
  let podcastTimerId = null;
  let podcastWatchdogId = null;
  let podcastStatusText = "";

  const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  let recordingKey = null;
  let activeRecognition = null;
  let recordingTimeoutId = null;
  const pronunStateMap = new Map();

  const sidebarMenuList = document.getElementById("sidebarMenuList");
  const breadcrumbNav = document.getElementById("breadcrumbNav");
  const mainContentMount = document.getElementById("mainContentMount");
  const drImportJsonInput = document.getElementById("drImportJsonInput");

  APP.initSharedShell();

  /* ========================================================================
     Date & Streak Math
     ======================================================================== */
  function formatDateKey(dateObj) {
    const pad = (n) => (n < 10 ? "0" + n : String(n));
    return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}`;
  }

  function getTodayKey() {
    return formatDateKey(new Date());
  }

  function getDaySeed() {
    const now = new Date();
    return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  }

  function computeStreaks(completedDates) {
    const set = new Set(completedDates);
    const todayKey = getTodayKey();

    // Current streak (includes today if done, or yesterday if today not yet done)
    const cur = new Date();
    if (!set.has(formatDateKey(cur))) {
      cur.setDate(cur.getDate() - 1);
    }
    let currentStreak = 0;
    while (set.has(formatDateKey(cur))) {
      currentStreak++;
      cur.setDate(cur.getDate() - 1);
    }

    // Best streak across history
    const sorted = [...set].sort();
    let bestStreak = 0;
    let run = 0;
    let prevDayNum = null;
    for (const dStr of sorted) {
      const parts = dStr.split("-").map(Number);
      const dayNum = Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000);
      if (prevDayNum !== null && dayNum === prevDayNum + 1) {
        run++;
      } else {
        run = 1;
      }
      if (run > bestStreak) bestStreak = run;
      prevDayNum = dayNum;
    }

    return {
      currentStreak,
      bestStreak,
      totalDays: set.size,
      doneToday: set.has(todayKey)
    };
  }

  function getTodayChecks() {
    const key = getTodayKey();
    const arr = store.data.dailyChecks[key];
    return new Set(Array.isArray(arr) ? arr : []);
  }

  async function setTodayChecks(checkSet) {
    const todayKey = getTodayKey();
    store.data.dailyChecks[todayKey] = [...checkSet];

    const coreIds = ["block-vocab", "block-phrase", "block-listen", "block-speak"];
    const allCoreDone = coreIds.every((id) => checkSet.has(id));
    const dateSet = new Set(store.data.completedDates);
    if (allCoreDone) {
      if (!dateSet.has(todayKey)) {
        dateSet.add(todayKey);
        APP.showToast("Tuyệt vời! Bạn đã hoàn thành lộ trình 60 - 120 phút hôm nay & giữ chuỗi Streak!");
      }
    }
    store.data.completedDates = [...dateSet].sort();
    await store.save();
    APP.renderCourseSidebar(sidebarMenuList, "daily-routine");
  }

  /* ========================================================================
     Focus Timer
     ======================================================================== */
  function formatClock(sec) {
    const s = Math.max(0, sec);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m < 10 ? "0" : ""}${m}:${r < 10 ? "0" : ""}${r}`;
  }

  function updateClockDom() {
    const el = document.getElementById("drTimerClock");
    if (el) el.textContent = formatClock(timerRemSec);
  }

  function stopTimer() {
    timerRunning = false;
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function toggleTimer() {
    if (timerRunning) {
      stopTimer();
      renderMain();
      return;
    }
    if (timerRemSec <= 0) timerRemSec = timerTotalSec;
    timerRunning = true;
    renderMain();
    timerInterval = setInterval(() => {
      timerRemSec--;
      updateClockDom();
      if (timerRemSec <= 0) {
        stopTimer();
        APP.showToast("Hết giờ tập trung! Bạn làm tốt lắm!");
        renderMain();
      }
    }, 1000);
  }

  /* ========================================================================
     Stage 1 Audio Engines (Loop, Mini-Podcast & Mic Pronunciation Check)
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
    const bar = document.getElementById("drPodcastBar");
    const btn = document.getElementById("drPodcastToggleBtn");
    if (btn) {
      btn.innerHTML = podcastPlaying
        ? `${PAUSE_ICON}<span>Dừng nghe thụ động</span>`
        : `${HEADPHONES_ICON}<span>Nghe thụ động 20 từ này</span>`;
    }
    if (!bar) return;
    if (!podcastPlaying) {
      bar.hidden = true;
      return;
    }
    const picks = getTodayPicks();
    const words = picks.todayWords;
    const cur = words[podcastIndex];
    bar.hidden = false;
    bar.innerHTML = `
      <div class="sw-podcast-left">
        <span class="pronun-rec-dot" style="background: var(--color-success);" aria-hidden="true"></span>
        <span>Đang phát (${podcastIndex + 1}/${words.length}): <strong>${cur ? APP.escapeHtml(cur.word) : ""}</strong> &bull; ${APP.escapeHtml(podcastStatusText)}</span>
      </div>
      <div class="sw-podcast-actions">
        <button type="button" class="pronun-mini-btn" id="drPodcastPrevBtn">&larr; Trước</button>
        <button type="button" class="pronun-mini-btn" id="drPodcastNextBtn">Sau &rarr;</button>
        <button type="button" class="pronun-mini-btn" id="drPodcastStopBtn">Dừng</button>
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
    const words = getTodayPicks().todayWords;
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
  function normPronun(raw) {
    return cleanSpokenText(raw)
      .toLowerCase()
      .replace(/[’'`]/g, "'")
      .replace(/[^a-z0-9'\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length;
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

  function evaluatePronun(expectedRaw, transcript) {
    const exp = normPronun(expectedRaw);
    const spk = normPronun(transcript);
    let score = 0;
    if (spk === exp) score = 96;
    else if (spk && spk.includes(exp)) score = Math.round(78 + (exp.length / spk.length) * 14);
    else if (spk && exp) score = Math.round(Math.max(0, 1 - levenshtein(exp, spk) / Math.max(exp.length, spk.length)) * 92);
    score = Math.max(0, Math.min(100, score));
    const level = score >= 85 ? "high" : score >= 65 ? "mid" : "low";
    const verdict = score >= 85 ? "Chuẩn xác!" : score >= 65 ? "Khá tốt!" : "Thử đọc lại nhé!";
    return { score, level, verdict, transcript };
  }

  function renderPronunPanelHtml(key) {
    const entry = pronunStateMap.get(key);
    if (!entry) return "";
    if (entry.status === "listening") {
      return `
        <div class="pronun-panel is-listening">
          <div class="pronun-top-row" style="margin-bottom:4px;">
            <div class="pronun-status-left">
              <span class="pronun-rec-dot" aria-hidden="true"></span>
              <strong>Đang ghi âm (${pronunLang === "en-GB" ? "UK" : "US"})…</strong>
            </div>
            <div class="pronun-actions">
              <button type="button" class="pronun-mini-btn" data-pronun-stop="${APP.escapeHtml(key)}">Dừng</button>
            </div>
          </div>
          <div class="pronun-detail-line">${entry.interim ? `Đang nghe thấy: <strong>"${APP.escapeHtml(entry.interim)}"</strong>` : "Nói rõ vào micro…"}</div>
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
          <div class="pronun-meter-wrap"><div class="pronun-meter-track"><div class="pronun-meter-fill" style="width:${r.score}%;"></div></div></div>
          <div class="pronun-detail-line">Bạn vừa đọc: <strong>"${APP.escapeHtml(r.transcript || "(không rõ)")}"</strong></div>
        </div>
      `;
    }
    return "";
  }

  function syncPronunButtons() {
    mainContentMount.querySelectorAll(".audio-mic-btn").forEach((btn) => {
      const isThis = recordingKey !== null && btn.dataset.pronunKey === recordingKey;
      btn.classList.toggle("is-recording", isThis);
      btn.setAttribute("aria-pressed", String(isThis));
      btn.innerHTML = `${isThis ? STOP_REC_ICON : MIC_ICON}<span>${isThis ? "Đang nghe..." : "Đọc"}</span>`;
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
      pronunStateMap.set(key, { status: "error", targetText, error: "Trình duyệt chưa hỗ trợ Micro. Hãy mở bằng Chrome hoặc Edge." });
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
    rec.continuous = false;

    recordingTimeoutId = setTimeout(() => {
      if (activeRecognition === rec && !finalized) {
        try { rec.stop(); } catch (_) {}
      }
    }, 8000);

    rec.onresult = (ev) => {
      if (activeRecognition !== rec) return;
      const res = ev.results[ev.results.length - 1];
      if (!res) return;
      const transcript = res[0] ? String(res[0].transcript || "").trim() : "";
      if (!res.isFinal) {
        const cur = pronunStateMap.get(key);
        if (cur && cur.status === "listening") {
          cur.interim = transcript;
          updatePronunSlot(key);
        }
        return;
      }
      finalized = true;
      pronunStateMap.set(key, { status: "result", targetText, result: evaluatePronun(targetText, transcript) });
      stopPronunCheck(true);
      updatePronunSlot(key);
    };

    rec.onerror = (ev) => {
      if (activeRecognition !== rec) return;
      finalized = true;
      const code = ev && ev.error ? ev.error : "";
      const msg = code === "not-allowed" ? "Chưa cấp quyền Micro." : "Chưa nghe rõ — thử lại nhé!";
      pronunStateMap.set(key, { status: "error", targetText, error: msg });
      stopPronunCheck(true);
      updatePronunSlot(key);
    };

    rec.onend = () => {
      if (activeRecognition !== rec || finalized) return;
      const cur = pronunStateMap.get(key);
      if (cur && cur.status === "listening" && cur.interim) {
        pronunStateMap.set(key, { status: "result", targetText, result: evaluatePronun(targetText, cur.interim) });
      } else {
        pronunStateMap.set(key, { status: "error", targetText, error: "Chưa nghe thấy giọng nói." });
      }
      stopPronunCheck(true);
      updatePronunSlot(key);
    };

    try { rec.start(); } catch (_) {
      pronunStateMap.set(key, { status: "error", targetText, error: "Không khởi động được Micro." });
      stopPronunCheck(true);
      updatePronunSlot(key);
    }
  }

  function syncTempQueueUi() {
    const queue = APP.loadTempPodcastQueue();
    const idSet = new Set(queue.map((x) => x.id));
    mainContentMount.querySelectorAll(".audio-temp-btn").forEach((btn) => {
      const inTemp = idSet.has(btn.dataset.tempId);
      btn.classList.toggle("is-in-temp", inTemp);
      btn.setAttribute("aria-pressed", String(inTemp));
      btn.innerHTML = `${inTemp ? TEMP_ADDED_ICON : TEMP_ADD_ICON}<span>${inTemp ? "Đã thêm tạm" : "Nghe tạm"}</span>`;
    });
  }

  window.addEventListener("focus", syncTempQueueUi);

  /* ========================================================================
     Daily Content Pickers (Sequential 20 words per topic until all IT Remote done)
     ======================================================================== */
  function getSwOverallProgress() {
    const totalWords = SW_TOPICS.reduce((sum, t) => sum + t.words.length, 0);
    if (store.data.swAllCompleted) {
      return { learnedBefore: totalWords, totalWords, pct: 100 };
    }
    let learnedBefore = 0;
    for (let i = 0; i < store.data.currentSwTopicIndex; i++) {
      learnedBefore += SW_TOPICS[i] ? SW_TOPICS[i].words.length : 0;
    }
    learnedBefore += store.data.currentSwWordOffset || 0;
    learnedBefore = Math.min(learnedBefore, totalWords);
    return {
      learnedBefore,
      totalWords,
      pct: totalWords > 0 ? Math.round((learnedBefore / totalWords) * 100) : 0
    };
  }

  function getTodayPicks() {
    const seed = getDaySeed();
    const swTopic = SW_TOPICS[store.data.currentSwTopicIndex] || SW_TOPICS[0];
    const topicLen = swTopic ? swTopic.words.length : 0;
    const startIdx = Math.min(Math.max(0, store.data.currentSwWordOffset || 0), Math.max(0, topicLen - 1));
    const endIdx = Math.min(startIdx + BATCH_SIZE, topicLen);
    const todayWords = swTopic ? swTopic.words.slice(startIdx, endIdx) : [];
    const todayPara =
      swTopic && Array.isArray(swTopic.paragraphs) && swTopic.paragraphs.length > 0
        ? swTopic.paragraphs[seed % swTopic.paragraphs.length]
        : null;

    const swPrompts = SP_PROMPTS.filter((p) => p.categoryId === "software");
    const todaySpeaking =
      swPrompts.length > 0
        ? swPrompts[seed % swPrompts.length]
        : SP_PROMPTS[seed % Math.max(1, SP_PROMPTS.length)] || null;

    const todayPhrases =
      phrasebookPreview.length > 0
        ? [
            phrasebookPreview[seed % phrasebookPreview.length],
            phrasebookPreview[(seed + 7) % phrasebookPreview.length]
          ]
        : [];

    return { swTopic, startIdx, endIdx, topicLen, todayWords, todayPara, todaySpeaking, todayPhrases };
  }

  async function loadPhrasebookPreview() {
    try {
      let resp = await fetch("/api/db/phrasebook", { cache: "no-store" });
      if (!resp.ok) resp = await fetch("data/phrasebook.json", { cache: "no-store" });
      if (resp.ok) {
        const json = await resp.json();
        if (json && Array.isArray(json.phrases)) phrasebookPreview = json.phrases;
      }
    } catch (_) {}
  }

  /* ========================================================================
     Rendering
     ======================================================================== */
  function renderSidebarAndBreadcrumb() {
    APP.renderCourseSidebar(sidebarMenuList, "daily-routine");
    breadcrumbNav.innerHTML = `
      <a href="index.html" class="breadcrumb-link">${APP.escapeHtml(APP.DATA.course.title)}</a>
      <span class="breadcrumb-sep" aria-hidden="true">${APP.ICONS.caretRight}</span>
      <span class="breadcrumb-current">Lộ trình 60 - 120 phút / ngày</span>
    `;
  }

  function renderHeatmapHtml(completedDates) {
    const set = new Set(completedDates);
    const todayKey = getTodayKey();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(calYear, calMonth, day);
      const key = formatDateKey(d);
      const isDone = set.has(key);
      const isToday = key === todayKey;
      const isFuture = key > todayKey;
      cells.push(
        `<div class="dr-heat-cell${isDone ? " is-done" : ""}${isToday ? " is-today" : ""}${isFuture ? " is-future" : ""}" title="${key}${isDone ? " • Đã hoàn thành" : isToday ? " • Hôm nay" : ""}">${day}</div>`
      );
    }
    return cells.join("");
  }

  function renderMain() {
    const stats = computeStreaks(store.data.completedDates);
    const checks = getTodayChecks();
    const picks = getTodayPicks();
    const coreCount = ["block-vocab", "block-phrase", "block-listen", "block-speak"].filter((id) => checks.has(id)).length;
    const totalBlocks = 4 + store.data.customTasks.length;
    const checkedTotal = coreCount + store.data.customTasks.filter((t) => checks.has(t.id)).length;
    const todayPct = Math.round((checkedTotal / Math.max(1, totalBlocks)) * 100);

    const topicSelectorHtml = SW_TOPICS.map(
      (t, idx) =>
        `<option value="${idx}"${idx === store.data.currentSwTopicIndex ? " selected" : ""}>#${t.priority} ${APP.escapeHtml(t.title)}</option>`
    ).join("");

    mainContentMount.innerHTML = `
      <div class="dr-hero-header">
        <div>
          <h1 class="learncourse-heading-xl">Lộ trình 60 - 120 phút mỗi ngày (Remote IT)</h1>
          <p class="dr-subtitle">Mỗi ngày dành 60 - 120 phút hoàn thành 4 chặng chuyên sâu bên dưới để giữ chuỗi Streak và làm chủ tiếng Anh trong môi trường công nghệ.</p>
        </div>
        ${
          IS_ADMIN
            ? `<button type="button" class="btn ${stats.doneToday ? "btn-success" : "btn-primary"}" id="drToggleTodayBtn">
                ${stats.doneToday ? "&#10003; Đã hoàn thành hôm nay" : "Đánh dấu hoàn thành hôm nay"}
              </button>`
            : `<span class="activity-status-pill" style="padding:6px 12px; font-size:12px;">Chế độ xem</span>`
        }
      </div>

      ${store.renderBarHtml(APP.escapeHtml)}

      <div class="dr-top-grid">
        <section class="dr-streak-card">
          <div class="dr-streak-main">
            <span class="dr-flame-circle" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor">
                <path d="M13.5 2.5C13.5 2.5 18 6.5 18 11.5C18 14.5 16.2 17.1 13.7 18.3C14.4 17.3 14.7 16 14.5 14.7C14.1 12.6 12.2 11.5 12.2 11.5C12.2 11.5 12.5 13.6 11.3 14.8C10.5 15.6 9.8 16.5 9.8 17.8C9.8 18.5 10.1 19.2 10.6 19.7C7.9 18.9 6 16.4 6 13.4C6 9.9 8.4 7.4 10.4 5.5C11.9 4.1 13.5 2.5 13.5 2.5Z"/>
              </svg>
            </span>
            <div>
              <div class="dr-streak-num">${stats.currentStreak} ngày Streak</div>
              <div class="dr-streak-label">${
                stats.doneToday
                  ? "Hôm nay đã giữ lửa thành công! Hẹn gặp bạn ngày mai."
                  : stats.currentStreak > 0
                    ? "Hoàn thành 4 chặng hôm nay để nối tiếp chuỗi ngày học!"
                    : "Bắt đầu ngày đầu tiên của chuỗi thói quen tiếng Anh Remote!"
              }</div>
            </div>
          </div>

          <div class="dr-stats-mini">
            <div class="dr-stat-pill">
              <strong>${stats.bestStreak} ngày</strong>
              <span>Kỷ lục Streak</span>
            </div>
            <div class="dr-stat-pill">
              <strong>${stats.totalDays} ngày</strong>
              <span>Tổng ngày đã học</span>
            </div>
            <div class="dr-stat-pill">
              <strong>${todayPct}%</strong>
              <span>Tiến độ hôm nay</span>
            </div>
          </div>

          <div class="dr-heatmap-header">
            <div class="dr-heatmap-title" style="margin:0;">Lịch học tháng ${calMonth + 1}/${calYear}</div>
            <div class="dr-heatmap-nav">
              <button type="button" class="pronun-mini-btn" id="drCalPrevBtn" title="Tháng trước">&larr;</button>
              <button type="button" class="pronun-mini-btn" id="drCalTodayBtn" title="Về tháng hiện tại">Tháng này</button>
              <button type="button" class="pronun-mini-btn" id="drCalNextBtn" title="Tháng sau">&rarr;</button>
            </div>
          </div>
          <div class="dr-heatmap-grid">${renderHeatmapHtml(store.data.completedDates)}</div>
        </section>

        <section class="dr-timer-card">
          <div>
            <div style="font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; color:var(--color-text-muted);">Đồng hồ tập trung</div>
            <div class="dr-timer-clock" id="drTimerClock">${formatClock(timerRemSec)}</div>
            <div style="font-size:12.5px; color:var(--color-text-secondary); margin-bottom:12px;">
              ${timerRunning ? "Đang đếm ngược — tập trung học nhé!" : "Chọn mốc thời gian rồi bấm Bắt đầu"}
            </div>
          </div>
          <div>
            <div class="dr-timer-presets">
              ${[30, 60, 90, 120]
                .map(
                  (m) =>
                    `<button type="button" class="pager-pill${timerTotalSec === m * 60 ? " is-active" : ""}" data-dr-timer-min="${m}">${m} phút</button>`
                )
                .join("")}
            </div>
            <div class="dr-timer-actions">
              <button type="button" class="btn ${timerRunning ? "btn-outline" : "btn-primary"}" id="drTimerToggleBtn" style="height:38px; padding:0 20px;">
                ${timerRunning ? "Tạm dừng" : "Bắt đầu"}
              </button>
              <button type="button" class="btn btn-outline" id="drTimerResetBtn" style="height:38px; padding:0 14px;">Đặt lại</button>
            </div>
          </div>
        </section>
      </div>

      <section class="contentblock dr-routine-card">
        <div class="dr-routine-header">
          <div>
            <h2 class="learncourse-heading" style="margin:0;">Kế hoạch 4 chặng hôm nay (${checkedTotal}/${totalBlocks})</h2>
            <div style="font-size:12.5px; color:var(--color-text-secondary); margin-top:2px;">Tích vào vòng tròn sau khi hoàn thành từng phần — tự động lưu vào <code>data/daily-routine.json</code>.</div>
          </div>
          <div class="dr-routine-topic-wrap" style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <label for="drSwTopicSelect" style="font-size:12px; font-weight:600; color:var(--color-text-muted);">Chủ đề Software đang học:</label>
            <select id="drSwTopicSelect" class="form-control" style="height:34px; width:auto; max-width:100%; padding:4px 10px; font-size:12.5px;">${topicSelectorHtml}</select>
          </div>
        </div>

        <div class="dr-block-list">
          <!-- Block 1: 20 Sequential Software Vocab (Collapsible) -->
          ${(() => {
            const swProg = getSwOverallProgress();
            const tempIdSet = new Set(APP.loadTempPodcastQueue().map((x) => x.id));
            const hasPrevBatch = store.data.currentSwWordOffset > 0 || store.data.currentSwTopicIndex > 0;
            const vocabCardsHtml = vocabExpanded
              ? `
                <div class="dr-vocab-expanded-panel">
                  <div class="dr-vocab-audio-bar">
                    <div class="dr-vocab-audio-group">
                      <span class="audio-setting-label">Tốc độ:</span>
                      <button type="button" class="pager-pill${speechRate === 0.72 ? " is-active" : ""}" data-rate="0.72">Chậm</button>
                      <button type="button" class="pager-pill${speechRate === 0.95 ? " is-active" : ""}" data-rate="0.95">Vừa</button>
                    </div>
                    <div class="dr-vocab-audio-group">
                      <span class="audio-setting-label">Nghỉ lặp:</span>
                      <button type="button" class="pager-pill${loopDelaySec === 1 ? " is-active" : ""}" data-delay="1">1s</button>
                      <button type="button" class="pager-pill${loopDelaySec === 2 ? " is-active" : ""}" data-delay="2">2s</button>
                      <button type="button" class="pager-pill${loopDelaySec === 3 ? " is-active" : ""}" data-delay="3">3s</button>
                    </div>
                    <div class="dr-vocab-audio-group">
                      <span class="audio-setting-label">Chấm đọc:</span>
                      <button type="button" class="pager-pill${pronunLang === "en-US" ? " is-active" : ""}" data-pronun-lang="en-US">US</button>
                      <button type="button" class="pager-pill${pronunLang === "en-GB" ? " is-active" : ""}" data-pronun-lang="en-GB">UK</button>
                    </div>
                    <button type="button" class="btn btn-podcast-launch" id="drPodcastToggleBtn" style="height:34px; min-width:auto; flex:0 0 auto; padding:0 12px; font-size:12.5px;">
                      ${HEADPHONES_ICON}<span>Nghe thụ động ${picks.todayWords.length} từ này</span>
                    </button>
                    <button type="button" class="btn btn-outline" id="drAddBatchTempBtn" style="height:34px; padding:0 12px; font-size:12.5px;">
                      + Thêm cả ${picks.todayWords.length} từ vào Nghe tạm
                    </button>
                  </div>
                  <div class="sw-podcast-bar" id="drPodcastBar" hidden></div>

                  <div class="dr-vocab-list">
                    ${picks.todayWords
                      .map((w, idx) => {
                        const globalNum = picks.startIdx + idx + 1;
                        const wordKey = `drsw:${picks.swTopic.id}:${w.word}`;
                        const isLooping = loopingKey === wordKey;
                        const isRecording = recordingKey === wordKey;
                        const tempId = APP.makeTempQueueId("software", picks.swTopic.id, w.word);
                        const isInTemp = tempIdSet.has(tempId);
                        const firstEx = w.examples && w.examples.length > 0 ? w.examples[0] : "";
                        return `
                          <div class="dr-vocab-item">
                            <div class="dr-vocab-item-head">
                              <span class="dr-vocab-num">${globalNum}.</span>
                              <strong class="dr-vocab-word">${APP.escapeHtml(w.word)}</strong>
                              ${w.pos ? `<span class="termlist-pos">${APP.escapeHtml(w.pos)}</span>` : ""}
                              ${w.phonetic ? `<span class="termlist-phonetic">${APP.escapeHtml(w.phonetic)}</span>` : ""}
                              <button type="button" class="audio-btn" data-speak="${APP.escapeHtml(w.word)}" data-lang="en-GB" title="Phát âm UK">${APP.ICONS.speaker}<span>UK</span></button>
                              <button type="button" class="audio-btn" data-speak="${APP.escapeHtml(w.word)}" data-lang="en-US" title="Phát âm US">${APP.ICONS.speaker}<span>US</span></button>
                              <button type="button" class="audio-btn audio-loop-btn${isLooping ? " is-looping" : ""}" data-loop-key="${APP.escapeHtml(wordKey)}" data-loop-text="${APP.escapeHtml(w.word)}" aria-pressed="${isLooping}">
                                ${isLooping ? PAUSE_ICON : LOOP_ICON}<span>${isLooping ? "Tạm dừng" : "Lặp"}</span>
                              </button>
                              <button type="button" class="audio-btn audio-mic-btn${isRecording ? " is-recording" : ""}" data-pronun-key="${APP.escapeHtml(wordKey)}" data-pronun-text="${APP.escapeHtml(w.word)}" aria-pressed="${isRecording}">
                                ${isRecording ? STOP_REC_ICON : MIC_ICON}<span>${isRecording ? "Đang nghe..." : "Đọc"}</span>
                              </button>
                              <button type="button" class="audio-btn audio-temp-btn${isInTemp ? " is-in-temp" : ""}" data-temp-id="${APP.escapeHtml(tempId)}" data-temp-word="${APP.escapeHtml(w.word)}" aria-pressed="${isInTemp}">
                                ${isInTemp ? TEMP_ADDED_ICON : TEMP_ADD_ICON}<span>${isInTemp ? "Đã thêm tạm" : "Nghe tạm"}</span>
                              </button>
                            </div>
                            <div class="pronun-panel-slot" data-pronun-panel="${APP.escapeHtml(wordKey)}">${renderPronunPanelHtml(wordKey)}</div>
                            <div class="dr-vocab-meaning">${APP.escapeHtml(cleanViMeaning(w.meaning))}</div>
                            ${
                              firstEx
                                ? `<div class="dr-vocab-ex">
                                     <button type="button" class="audio-btn audio-btn-inline" data-speak="${APP.escapeHtml(firstEx)}" data-lang="en-US" title="Nghe ví dụ">${APP.ICONS.speaker}</button>
                                     <span>${APP.formatExampleHtml(firstEx)}</span>
                                   </div>`
                                : ""
                            }
                          </div>
                        `;
                      })
                      .join("")}
                  </div>
                </div>
              `
              : "";

            return `
              <div class="dr-block${checks.has("block-vocab") ? " is-checked" : ""}">
                <button type="button" class="dr-check-btn" data-dr-check="block-vocab" aria-label="Đánh dấu xong Chặng 1">${APP.ICONS.check}</button>
                <div class="dr-block-body">
                  <div class="dr-block-top">
                    <span class="dr-block-title">Chặng 1: Học ${picks.todayWords.length} từ vựng Software mới (theo thứ tự từng chủ đề)</span>
                    <span class="dr-block-time">20–30 phút</span>
                  </div>
                  <p class="dr-block-desc">
                    Chủ đề đang học: <strong>${picks.swTopic ? `#${picks.swTopic.priority} ${APP.escapeHtml(picks.swTopic.title)}` : ""}</strong>
                    &bull; Từ <strong>${picks.startIdx + 1}–${picks.endIdx}</strong> / ${picks.topicLen}
                    &bull; Tiến độ toàn bộ IT Remote: <strong>${swProg.learnedBefore}/${swProg.totalWords} từ (${swProg.pct}%)</strong>
                  </p>

                  <div class="progress-track" style="height:7px; margin-bottom:10px;">
                    <div class="progress-bar" style="width:${swProg.pct}%;"></div>
                  </div>

                  ${
                    store.data.swAllCompleted
                      ? `<div class="dr-preview-box" style="border-color:rgba(16,185,129,0.45); background:var(--color-success-bg); color:var(--color-success); font-weight:600;">
                           Chúc mừng! Bạn đã học hết toàn bộ ${swProg.totalWords} từ vựng IT Remote! Bạn có thể bấm "Học lại từ Chủ đề #1" để ôn vòng mới.
                         </div>`
                      : ""
                  }

                  <button type="button" class="dr-vocab-collapse-btn${vocabExpanded ? " is-open" : ""}" id="drToggleVocabExpandBtn" aria-expanded="${vocabExpanded}">
                    <span>${vocabExpanded ? "▲ Thu gọn danh sách 20 từ" : `▼ Mở rộng ${picks.todayWords.length} từ vựng hôm nay (Từ ${picks.startIdx + 1}–${picks.endIdx})`}</span>
                    <span class="dr-collapse-hint">UK / US &bull; Lặp &bull; Đọc &bull; Nghe tạm</span>
                  </button>

                  ${vocabCardsHtml}

                  <div class="dr-block-actions" style="margin-top:10px;">
                    ${
                      hasPrevBatch
                        ? `<button type="button" class="btn btn-outline" id="drPrevBatchBtn" style="height:34px; padding:0 12px; font-size:12.5px;">&larr; 20 từ trước</button>`
                        : ""
                    }
                    <button type="button" class="btn btn-success" id="drNextBatchBtn" style="height:34px; padding:0 14px; font-size:13px;">
                      ${
                        store.data.swAllCompleted
                          ? "Học lại từ Chủ đề #1 &rarr;"
                          : picks.endIdx >= picks.topicLen && store.data.currentSwTopicIndex < SW_TOPICS.length - 1
                            ? "Xong chủ đề này &rarr; Sang chủ đề tiếp theo"
                            : "Xong 20 từ này &rarr; 20 từ tiếp theo"
                      }
                    </button>
                    <a href="software-vocab.html?topic=${picks.swTopic ? encodeURIComponent(picks.swTopic.id) : "standup"}" class="btn btn-outline" style="height:34px; padding:0 14px; font-size:13px;">Mở trang Từ vựng Software &rarr;</a>
                  </div>
                </div>
              </div>
            `;
          })()}

          <!-- Block 2: 5m Survival Phrases -->
          <div class="dr-block${checks.has("block-phrase") ? " is-checked" : ""}">
            <button type="button" class="dr-check-btn" data-dr-check="block-phrase" aria-label="Đánh dấu xong Chặng 2">${APP.ICONS.check}</button>
            <div class="dr-block-body">
              <div class="dr-block-top">
                <span class="dr-block-title">Chặng 2: Đọc thuộc 2 mẫu câu sinh tồn Dev Remote</span>
                <span class="dr-block-time">10–20 phút</span>
              </div>
              <p class="dr-block-desc">Nghe và đọc to 2 mẫu câu giao tiếp thực tế dưới đây để nhớ phản xạ miệng:</p>
              ${
                picks.todayPhrases.length > 0
                  ? `
                <div class="dr-preview-box">
                  ${picks.todayPhrases
                    .map(
                      (p) => `
                    <div style="margin-bottom:8px;">
                      <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px;">
                        <strong style="color:var(--color-text); flex:1 1 200px; min-width:0;">${APP.escapeHtml(p.english)}</strong>
                        <button type="button" class="audio-btn" data-speak="${APP.escapeHtml(p.english.replace(/[\[\]]/g, ""))}" data-lang="en-US">${APP.ICONS.speaker}<span>Nghe</span></button>
                      </div>
                      <div style="font-size:12px; color:var(--color-text-muted);">${APP.escapeHtml(p.vietnamese)}</div>
                    </div>
                  `
                    )
                    .join("")}
                </div>
              `
                  : ""
              }
              <div class="dr-block-actions">
                <a href="phrasebook.html" class="btn btn-outline" style="height:34px; padding:0 14px; font-size:13px;">Mở Bộ mẫu câu Sinh tồn &rarr;</a>
              </div>
            </div>
          </div>

          <!-- Block 3: 5m Listening / Shadowing -->
          <div class="dr-block${checks.has("block-listen") ? " is-checked" : ""}">
            <button type="button" class="dr-check-btn" data-dr-check="block-listen" aria-label="Đánh dấu xong Chặng 3">${APP.ICONS.check}</button>
            <div class="dr-block-body">
              <div class="dr-block-top">
                <span class="dr-block-title">Chặng 3: Nghe thụ động / Đọc nhại 1 đoạn văn mẫu</span>
                <span class="dr-block-time">15–35 phút</span>
              </div>
              <p class="dr-block-desc">Nghe đoạn văn mẫu hôm nay (hoặc mở Vocab Podcast 5 phút) để tai quen ngữ điệu công việc:</p>
              ${
                picks.todayPara
                  ? `
                <div class="dr-preview-box">
                  <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; margin-bottom:4px;">
                    <strong style="flex:1 1 200px; min-width:0;">${APP.escapeHtml(picks.todayPara.title)}</strong>
                    <button type="button" class="audio-btn" data-speak="${APP.escapeHtml(picks.todayPara.english.replace(/[\[\]]/g, ""))}" data-lang="en-US">${APP.ICONS.speaker}<span>Nghe mẫu</span></button>
                  </div>
                  <div style="color:var(--color-text-secondary);">${APP.formatExampleHtml(picks.todayPara.english)}</div>
                </div>
              `
                  : ""
              }
              <div class="dr-block-actions">
                <a href="podcast.html?list=1" class="btn btn-outline" style="height:34px; padding:0 14px; font-size:13px;">Mở Vocab Podcast &rarr;</a>
              </div>
            </div>
          </div>

          <!-- Block 4: 5m Speaking Reflex -->
          <div class="dr-block${checks.has("block-speak") ? " is-checked" : ""}">
            <button type="button" class="dr-check-btn" data-dr-check="block-speak" aria-label="Đánh dấu xong Chặng 4">${APP.ICONS.check}</button>
            <div class="dr-block-body">
              <div class="dr-block-top">
                <span class="dr-block-title">Chặng 4: Ghi âm phản xạ Speaking 30 giây</span>
                <span class="dr-block-time">15–35 phút</span>
              </div>
              <p class="dr-block-desc">Thử trả lời thành tiếng câu hỏi phỏng vấn / kỹ thuật hôm nay và nghe lại giọng mình:</p>
              ${
                picks.todaySpeaking
                  ? `
                <div class="dr-preview-box">
                  <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px;">
                    <strong style="flex:1 1 200px; min-width:0;">${APP.escapeHtml(picks.todaySpeaking.question)}</strong>
                    <button type="button" class="audio-btn" data-speak="${APP.escapeHtml(picks.todaySpeaking.question)}" data-lang="en-US">${APP.ICONS.speaker}<span>Nghe</span></button>
                  </div>
                  <div style="font-size:12px; color:var(--color-text-muted); margin-top:4px;">${APP.escapeHtml(picks.todaySpeaking.viHint)}</div>
                </div>
              `
                  : ""
              }
              <div class="dr-block-actions">
                <a href="speaking.html?cat=software" class="btn btn-primary" style="height:34px; padding:0 14px; font-size:13px;">Luyện nói ngay &rarr;</a>
              </div>
            </div>
          </div>

          <!-- User Custom Daily Habits -->
          ${store.data.customTasks
            .map(
              (ct) => `
            <div class="dr-block${checks.has(ct.id) ? " is-checked" : ""}">
              <button type="button" class="dr-check-btn" data-dr-check="${APP.escapeHtml(ct.id)}" aria-label="Đánh dấu xong"${IS_ADMIN ? "" : " disabled style=\"cursor:default; opacity:0.6;\""}>${APP.ICONS.check}</button>
              <div class="dr-block-body">
                <div class="dr-block-top">
                  <span class="dr-block-title">${APP.escapeHtml(ct.title)}</span>
                  <div style="display:flex; align-items:center; gap:6px;">
                    <span class="dr-block-time">${ct.minutes} phút</span>
                    ${IS_ADMIN ? `<button type="button" class="pronun-mini-btn" data-dr-del-task="${APP.escapeHtml(ct.id)}" style="color:var(--color-danger);">Xóa</button>` : ""}
                  </div>
                </div>
              </div>
            </div>
          `
            )
            .join("")}
        </div>

        ${
          IS_ADMIN
            ? `<form class="dr-custom-add-form" id="drAddCustomTaskForm">
                <input type="text" class="form-control" id="drCustomTaskTitle" placeholder="Thêm mục tiêu hằng ngày của riêng bạn (VD: Xem 1 video AWS trên YouTube 5p)..." required />
                <input type="number" class="form-control" id="drCustomTaskMin" min="1" max="60" value="5" style="width:82px; padding:8px 10px;" title="Số phút" />
                <button type="submit" class="btn btn-outline">+ Thêm mục tiêu</button>
              </form>`
            : ""
        }
      </section>
    `;

    const topicSel = document.getElementById("drSwTopicSelect");
    if (topicSel) {
      topicSel.addEventListener("change", async (e) => {
        stopLoop(true);
        stopPodcast(true);
        stopPronunCheck(false);
        store.data.currentSwTopicIndex = parseInt(e.target.value, 10) || 0;
        store.data.currentSwWordOffset = 0;
        store.data.swAllCompleted = false;
        podcastIndex = 0;
        await store.save();
        renderMain();
      });
    }
    updatePodcastBarUi();

    const addForm = document.getElementById("drAddCustomTaskForm");
    if (addForm) {
      addForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const titleEl = document.getElementById("drCustomTaskTitle");
        const minEl = document.getElementById("drCustomTaskMin");
        const title = titleEl ? titleEl.value.trim() : "";
        if (!title) return;
        store.data.customTasks.push({
          id: `ct_${Date.now().toString(36)}`,
          title,
          minutes: Math.max(1, parseInt(minEl ? minEl.value : "5", 10) || 5)
        });
        await store.save();
        APP.showToast("Đã thêm mục tiêu mới vào JSON!");
        renderMain();
      });
    }
  }

  /* ========================================================================
     Events
     ======================================================================== */
  mainContentMount.addEventListener("click", async (e) => {
    const jdbBtn = e.target.closest("[data-jdb-action]");
    if (jdbBtn) {
      const act = jdbBtn.dataset.jdbAction;
      if (act === "connect") {
        const res = await store.connectFile();
        if (res.ok) APP.showToast(`Đã kết nối trực tiếp với ${res.fileName}!`);
        renderMain();
      } else if (act === "export") {
        store.exportFile();
        APP.showToast("Đã tải file daily-routine.json!");
      } else if (act === "import") {
        drImportJsonInput.click();
      } else if (act === "reload") {
        try {
          await store.reloadOriginal();
          APP.showToast("Đã tải lại dữ liệu từ data/daily-routine.json gốc!");
          renderSidebarAndBreadcrumb();
          renderMain();
        } catch (_) {
          APP.showToast("Không tải lại được file gốc.");
        }
      }
      return;
    }

    if (e.target.closest("#drToggleTodayBtn")) {
      if (!IS_ADMIN) return;
      const todayKey = getTodayKey();
      const dateSet = new Set(store.data.completedDates);
      if (dateSet.has(todayKey)) {
        dateSet.delete(todayKey);
        APP.showToast("Đã bỏ đánh dấu hoàn thành hôm nay.");
      } else {
        dateSet.add(todayKey);
        APP.showToast("Đã cộng 🔥 Streak cho ngày hôm nay!");
      }
      store.data.completedDates = [...dateSet].sort();
      await store.save();
      renderSidebarAndBreadcrumb();
      renderMain();
      return;
    }

    const checkBtn = e.target.closest("[data-dr-check]");
    if (checkBtn) {
      if (!IS_ADMIN) {
        APP.showToast("Tài khoản khách chỉ có quyền xem.");
        return;
      }
      const id = checkBtn.dataset.drCheck;
      const set = getTodayChecks();
      if (set.has(id)) set.delete(id);
      else set.add(id);
      await setTodayChecks(set);
      renderMain();
      return;
    }

    const delTaskBtn = e.target.closest("[data-dr-del-task]");
    if (delTaskBtn) {
      if (!IS_ADMIN) return;
      const id = delTaskBtn.dataset.drDelTask;
      store.data.customTasks = store.data.customTasks.filter((t) => t.id !== id);
      await store.save();
      APP.showToast("Đã xóa mục tiêu khỏi JSON.");
      renderMain();
      return;
    }

    const presetBtn = e.target.closest("[data-dr-timer-min]");
    if (presetBtn) {
      stopTimer();
      const mins = parseInt(presetBtn.dataset.drTimerMin, 10) || 20;
      timerTotalSec = mins * 60;
      timerRemSec = timerTotalSec;
      renderMain();
      return;
    }

    if (e.target.closest("#drTimerToggleBtn")) {
      toggleTimer();
      return;
    }

    if (e.target.closest("#drCalPrevBtn")) {
      calMonth--;
      if (calMonth < 0) { calMonth = 11; calYear--; }
      renderMain();
      return;
    }
    if (e.target.closest("#drCalNextBtn")) {
      calMonth++;
      if (calMonth > 11) { calMonth = 0; calYear++; }
      renderMain();
      return;
    }
    if (e.target.closest("#drCalTodayBtn")) {
      const now = new Date();
      calYear = now.getFullYear();
      calMonth = now.getMonth();
      renderMain();
      return;
    }

    if (e.target.closest("#drToggleVocabExpandBtn")) {
      vocabExpanded = !vocabExpanded;
      if (!vocabExpanded) {
        stopLoop(true);
        stopPodcast(true);
        stopPronunCheck(false);
      }
      renderMain();
      return;
    }

    if (e.target.closest("#drNextBatchBtn")) {
      stopLoop(true);
      stopPodcast(true);
      stopPronunCheck(false);
      podcastIndex = 0;
      const picks = getTodayPicks();
      if (store.data.swAllCompleted) {
        store.data.currentSwTopicIndex = 0;
        store.data.currentSwWordOffset = 0;
        store.data.swAllCompleted = false;
        await store.save();
        APP.showToast("Bắt đầu ôn vòng mới từ Chủ đề #1!");
        renderMain();
        return;
      }
      const nextOffset = picks.startIdx + BATCH_SIZE;
      if (nextOffset < picks.topicLen) {
        store.data.currentSwWordOffset = nextOffset;
        APP.showToast(`Đã chuyển sang 20 từ tiếp theo (${nextOffset + 1}–${Math.min(nextOffset + BATCH_SIZE, picks.topicLen)})!`);
      } else if (store.data.currentSwTopicIndex + 1 < SW_TOPICS.length) {
        store.data.currentSwTopicIndex += 1;
        store.data.currentSwWordOffset = 0;
        const nextTopic = SW_TOPICS[store.data.currentSwTopicIndex];
        APP.showToast(`Hoàn thành chủ đề! Chuyển sang #${nextTopic.priority} ${nextTopic.title}`);
      } else {
        store.data.swAllCompleted = true;
        APP.showToast("Chúc mừng! Bạn đã học hết toàn bộ từ vựng IT Remote!");
      }
      // Also mark block-vocab done for today when admin finishes a batch
      if (IS_ADMIN) {
        const set = getTodayChecks();
        set.add("block-vocab");
        await setTodayChecks(set);
      } else {
        await store.save();
      }
      renderMain();
      return;
    }

    if (e.target.closest("#drPrevBatchBtn")) {
      stopLoop(true);
      stopPodcast(true);
      stopPronunCheck(false);
      podcastIndex = 0;
      store.data.swAllCompleted = false;
      if (store.data.currentSwWordOffset >= BATCH_SIZE) {
        store.data.currentSwWordOffset -= BATCH_SIZE;
      } else if (store.data.currentSwTopicIndex > 0) {
        store.data.currentSwTopicIndex -= 1;
        const prevTopic = SW_TOPICS[store.data.currentSwTopicIndex];
        const lastStart = Math.max(0, Math.floor((prevTopic.words.length - 1) / BATCH_SIZE) * BATCH_SIZE);
        store.data.currentSwWordOffset = lastStart;
      }
      await store.save();
      renderMain();
      return;
    }

    if (e.target.closest("#drAddBatchTempBtn")) {
      const picks = getTodayPicks();
      let addedCount = 0;
      for (const w of picks.todayWords) {
        const tempId = APP.makeTempQueueId("software", picks.swTopic.id, w.word);
        if (!APP.isInTempPodcastQueue(tempId)) {
          APP.toggleTempPodcastItem({
            id: tempId,
            source: "software",
            sourceLabel: `#${picks.swTopic.priority} ${picks.swTopic.title}`,
            topicId: picks.swTopic.id,
            word: w.word,
            pos: w.pos,
            phonetic: w.phonetic,
            meaning: w.meaning,
            examples: w.examples,
            image: ""
          });
          addedCount++;
        }
      }
      syncTempQueueUi();
      APP.showToast(
        addedCount > 0
          ? `Đã thêm ${addedCount} từ mới vào danh sách Nghe tạm!`
          : "Cả 20 từ này đều đã có trong danh sách Nghe tạm!"
      );
      return;
    }

    if (e.target.closest("#drPodcastToggleBtn")) {
      if (podcastPlaying) stopPodcast(true);
      else startPodcast();
      return;
    }
    if (e.target.closest("#drPodcastStopBtn")) {
      stopPodcast(true);
      return;
    }
    if (e.target.closest("#drPodcastPrevBtn")) {
      if (podcastPlaying) playPodcastAt(podcastIndex - 1);
      return;
    }
    if (e.target.closest("#drPodcastNextBtn")) {
      if (podcastPlaying) playPodcastAt(podcastIndex + 1);
      return;
    }

    const rateBtn = e.target.closest("[data-rate]");
    if (rateBtn) {
      const r = parseFloat(rateBtn.dataset.rate);
      if (r === 0.72 || r === 0.95) {
        speechRate = r;
        try { localStorage.setItem(RATE_STORAGE_KEY, String(r)); } catch (_) {}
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
        try { localStorage.setItem(DELAY_STORAGE_KEY, String(d)); } catch (_) {}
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
        try { localStorage.setItem(PRONUN_LANG_STORAGE_KEY, l); } catch (_) {}
        mainContentMount.querySelectorAll("[data-pronun-lang]").forEach((b) => {
          b.classList.toggle("is-active", b.dataset.pronunLang === pronunLang);
        });
        APP.showToast(l === "en-GB" ? "Giọng chấm: UK" : "Giọng chấm: US");
      }
      return;
    }

    const micBtn = e.target.closest(".audio-mic-btn");
    if (micBtn) {
      e.stopPropagation();
      const key = micBtn.dataset.pronunKey;
      if (recordingKey === key) stopPronunCheck(false);
      else startPronunCheck(key, micBtn.dataset.pronunText);
      return;
    }
    const stopBtn = e.target.closest("[data-pronun-stop]");
    if (stopBtn) { stopPronunCheck(false); return; }
    const retryBtn = e.target.closest("[data-pronun-retry]");
    if (retryBtn) { startPronunCheck(retryBtn.dataset.pronunRetry, retryBtn.dataset.pronunText); return; }
    const closeBtn = e.target.closest("[data-pronun-close]");
    if (closeBtn) {
      const key = closeBtn.dataset.pronunClose;
      if (recordingKey === key) stopPronunCheck(false);
      pronunStateMap.delete(key);
      updatePronunSlot(key);
      return;
    }

    const loopBtn = e.target.closest(".audio-loop-btn");
    if (loopBtn) {
      e.stopPropagation();
      const key = loopBtn.dataset.loopKey;
      if (loopingKey === key) stopLoop(true);
      else startLoop(key, loopBtn.dataset.loopText);
      return;
    }

    const tempBtn = e.target.closest(".audio-temp-btn");
    if (tempBtn) {
      e.stopPropagation();
      const picks = getTodayPicks();
      const term = picks.todayWords.find((w) => w.word === tempBtn.dataset.tempWord);
      if (!term) return;
      const tempId = APP.makeTempQueueId("software", picks.swTopic.id, term.word);
      const res = APP.toggleTempPodcastItem({
        id: tempId,
        source: "software",
        sourceLabel: `#${picks.swTopic.priority} ${picks.swTopic.title}`,
        topicId: picks.swTopic.id,
        word: term.word,
        pos: term.pos,
        phonetic: term.phonetic,
        meaning: term.meaning,
        examples: term.examples,
        image: ""
      });
      syncTempQueueUi();
      APP.showToast(res.added ? `Đã thêm "${term.word}" vào Nghe tạm (${res.count} từ)` : `Đã bỏ "${term.word}" khỏi Nghe tạm`);
      return;
    }

    if (e.target.closest("[data-speak]")) {
      stopPronunCheck(false);
      stopPodcast(false);
      if (loopingKey !== null) stopLoop(false);
    }

    if (e.target.closest("#drTimerResetBtn")) {
      stopTimer();
      timerRemSec = timerTotalSec;
      renderMain();
    }
  });

  drImportJsonInput.addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    drImportJsonInput.value = "";
    if (!file) return;
    try {
      await store.importFile(file);
      APP.showToast("Đã nhập tiến độ & Streak từ file JSON!");
      renderSidebarAndBreadcrumb();
      renderMain();
    } catch (_) {
      APP.showToast("File JSON không hợp lệ.");
    }
  });

  window.addEventListener("pagehide", () => {
    stopTimer();
    stopLoop(true);
    stopPodcast(true);
    stopPronunCheck(false);
  });

  (async function start() {
    renderSidebarAndBreadcrumb();
    await Promise.all([store.load(), loadPhrasebookPreview()]);
    renderSidebarAndBreadcrumb();
    renderMain();
  })();
})();
