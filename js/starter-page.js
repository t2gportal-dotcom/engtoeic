/* starter.html — 300 Natural Everyday & Workplace English Phrases for Beginners */
(function () {
  "use strict";

  const APP = window.BT_TOEIC_APP;
  const STARTER = window.BT_TOEIC_STARTER_DATA;
  const TOPICS = STARTER.TOPICS;
  const ALL_PHRASES = STARTER.ALL_PHRASES;

  const MASTERED_KEY = "bt_toeic_starter_mastered_v1";
  const FAVORITES_KEY = "bt_toeic_starter_favorites_v1";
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

  function loadIdSet(key) {
    try {
      const arr = JSON.parse(localStorage.getItem(key) || "[]");
      if (Array.isArray(arr)) return new Set(arr);
    } catch (_) {}
    return new Set();
  }

  function saveIdSet(key, set) {
    try {
      localStorage.setItem(key, JSON.stringify([...set]));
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

  const requestedTopic = APP.getQueryParam("topic", "all");
  const validSpecial = new Set(["all", "favorites", "unmastered", "daily", "work"]);
  let activeScope =
    validSpecial.has(requestedTopic) || TOPICS.some((t) => t.id === requestedTopic)
      ? requestedTopic
      : "all";

  let masteredSet = loadIdSet(MASTERED_KEY);
  let favoritesSet = loadIdSet(FAVORITES_KEY);
  let searchQuery = "";
  let pageFilter = "1";
  const PAGE_SIZE = 25;
  let maskVi = false;
  let isShuffled = false;
  let shuffledIds = [];
  let speechRate = loadSpeechRate();
  let loopDelaySec = loadLoopDelay();
  let pronunLang = loadPronunLang();

  /* Loop state */
  let loopingId = null;
  let loopSessionId = 0;
  let loopTimerId = null;

  /* Inline Mini-Podcast state */
  let podcastPlaying = false;
  let podcastIndex = 0;
  let podcastSessionId = 0;
  let podcastTimerId = null;
  let podcastWatchdogId = null;
  let podcastStatusText = "";

  /* Mic Pronunciation Check state */
  const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  let recordingId = null;
  let activeRec = null;
  let recTimerId = null;
  const pronunMap = new Map();

  /* DOM Refs */
  const starterSidebarList = document.getElementById("starterSidebarList");
  const breadcrumbNav = document.getElementById("breadcrumbNav");
  const mainContentMount = document.getElementById("mainContentMount");
  const mainScrollArea = document.getElementById("mainScrollArea");

  APP.initSharedShell({
    onProgressReset: () => {
      masteredSet = new Set();
      favoritesSet = new Set();
      saveIdSet(MASTERED_KEY, masteredSet);
      saveIdSet(FAVORITES_KEY, favoritesSet);
      renderAll();
    }
  });

  /* ========================================================================
     Voice, Loop, Mini-Podcast & Mic Engines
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
      const isThis = loopingId !== null && btn.dataset.loopId === loopingId;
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
    loopingId = null;
    if (cancelSpeech && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    syncLoopButtons();
  }

  function startLoop(id, text) {
    if (!("speechSynthesis" in window)) {
      APP.showToast("Trình duyệt không hỗ trợ phát âm tự động");
      return;
    }
    stopPodcast(false);
    stopPronun(false);
    stopLoop(true);
    loopingId = id;
    const mySession = loopSessionId;
    syncLoopButtons();

    function speakOnce() {
      if (mySession !== loopSessionId) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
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

  /* Inline Mini-Podcast */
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
    const bar = document.getElementById("starterPodcastBar");
    const btn = document.getElementById("starterPodcastToggleBtn");
    if (btn) {
      btn.innerHTML = podcastPlaying
        ? `${PAUSE_ICON}<span>Dừng nghe thụ động</span>`
        : `${HEADPHONES_ICON}<span>Nghe thụ động mục này</span>`;
    }
    if (!bar) return;
    if (!podcastPlaying) {
      bar.hidden = true;
      return;
    }
    const items = getFilteredPhrases();
    const cur = items[podcastIndex];
    bar.hidden = false;
    bar.innerHTML = `
      <div class="sw-podcast-left">
        <span class="pronun-rec-dot" style="background: var(--color-success);" aria-hidden="true"></span>
        <span>Đang phát (${podcastIndex + 1}/${items.length}): <strong>${cur ? APP.escapeHtml(cur.en) : ""}</strong> &bull; ${APP.escapeHtml(podcastStatusText)}</span>
      </div>
      <div class="sw-podcast-actions">
        <button type="button" class="pronun-mini-btn" id="starterPodPrevBtn">&larr; Trước</button>
        <button type="button" class="pronun-mini-btn" id="starterPodNextBtn">Sau &rarr;</button>
        <button type="button" class="pronun-mini-btn" id="starterPodStopBtn">Dừng</button>
      </div>
    `;
  }

  function speakPodcastStep(text, lang, rate, sessionId, onDone) {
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
      podcastWatchdogId = setTimeout(finish, Math.min(14000, Math.max(4500, text.length * 140)));
      window.speechSynthesis.speak(u);
    } catch (_) {
      onDone();
    }
  }

  function playPodcastAt(idx) {
    const items = getFilteredPhrases();
    if (!items.length) {
      stopPodcast(true);
      return;
    }
    podcastIndex = ((idx % items.length) + items.length) % items.length;
    const item = items[podcastIndex];
    const mySession = ++podcastSessionId;

    const steps = [
      { type: "speak", text: item.en, lang: "en-US", label: "Đọc tiếng Anh (US)" },
      { type: "pause", ms: 750, label: "Nghỉ ngắn…" },
      { type: "speak", text: item.en, lang: "en-GB", label: "Đọc tiếng Anh (UK)" },
      { type: "pause", ms: loopDelaySec * 1000, label: `Nghỉ ${loopDelaySec}s…` },
      { type: "speak", text: item.vi, lang: "vi-VN", label: "Nghĩa tiếng Việt" },
      { type: "pause", ms: loopDelaySec * 1000, label: "Chuyển câu tiếp theo…" }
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
      if (st.type === "pause") {
        podcastTimerId = setTimeout(nextStep, st.ms);
      } else {
        speakPodcastStep(st.text, st.lang, speechRate, mySession, nextStep);
      }
    }
    nextStep();
  }

  function startPodcast() {
    if (!("speechSynthesis" in window)) {
      APP.showToast("Trình duyệt không hỗ trợ phát âm tự động");
      return;
    }
    const items = getFilteredPhrases();
    if (!items.length) {
      APP.showToast("Không có câu nào để phát trong mục này");
      return;
    }
    stopLoop(true);
    stopPronun(false);
    podcastPlaying = true;
    playPodcastAt(podcastIndex);
  }

  /* Mic Pronunciation Check */
  function normTokens(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/[’'`]/g, "'")
      .replace(/[^a-z0-9'\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .split(" ")
      .filter(Boolean);
  }

  function evaluateSentence(expected, transcript) {
    const expWords = String(expected || "").split(/\s+/).filter(Boolean);
    const spokenSet = new Set(normTokens(transcript));
    let matched = 0;
    const tokens = expWords.map((w) => {
      const nw = w.toLowerCase().replace(/[’'`]/g, "'").replace(/[^a-z0-9']/g, "");
      const ok = !nw || spokenSet.has(nw);
      if (ok && nw) matched++;
      return { text: w, matched: ok };
    });
    const totalAlpha = expWords.filter((w) => w.toLowerCase().replace(/[^a-z0-9']/g, "")).length || 1;
    const score = Math.round(Math.min(100, (matched / totalAlpha) * 100));
    const level = score >= 82 ? "high" : score >= 60 ? "mid" : "low";
    const verdict =
      score >= 82
        ? "Rất tự nhiên & rõ ràng!"
        : score >= 60
          ? "Khá tốt — thử đọc lại thêm 1 lần nhé!"
          : "Thử đọc chậm và rõ từng cụm nhé!";
    return { score, level, verdict, transcript, tokens };
  }

  function renderPronunPanelHtml(id) {
    const entry = pronunMap.get(id);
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
              <button type="button" class="pronun-mini-btn" data-pronun-stop="${APP.escapeHtml(id)}">Dừng</button>
            </div>
          </div>
          <div class="pronun-detail-line">${
            entry.interim
              ? `Đang nghe thấy: <strong>"${APP.escapeHtml(entry.interim)}"</strong>`
              : "Hãy đọc to và tự nhiên cả câu vào micro."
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
              <button type="button" class="pronun-mini-btn" data-pronun-retry="${APP.escapeHtml(id)}" data-pronun-text="${APP.escapeHtml(entry.targetText)}">Thử lại</button>
              <button type="button" class="pronun-mini-btn" data-pronun-close="${APP.escapeHtml(id)}">&times;</button>
            </div>
          </div>
          <div class="pronun-detail-line">${APP.escapeHtml(entry.error)}</div>
        </div>
      `;
    }
    if (entry.status === "result" && entry.result) {
      const r = entry.result;
      const breakdown = r.tokens
        .map((t) => `<span class="${t.matched ? "pronun-word-match" : "pronun-word-miss"}">${APP.escapeHtml(t.text)}</span>`)
        .join(" ");
      return `
        <div class="pronun-panel is-${r.level}">
          <div class="pronun-top-row">
            <div class="pronun-status-left">
              <span class="pronun-verdict-badge">${APP.escapeHtml(r.verdict)}</span>
              <span class="pronun-score-value">${r.score}%</span>
            </div>
            <div class="pronun-actions">
              <button type="button" class="pronun-mini-btn" data-pronun-retry="${APP.escapeHtml(id)}" data-pronun-text="${APP.escapeHtml(entry.targetText)}">Đọc lại</button>
              <button type="button" class="pronun-mini-btn" data-pronun-close="${APP.escapeHtml(id)}">&times;</button>
            </div>
          </div>
          <div class="pronun-meter-wrap" role="progressbar" aria-valuenow="${r.score}" aria-valuemin="0" aria-valuemax="100">
            <div class="pronun-meter-track"><div class="pronun-meter-fill" style="width:${r.score}%;"></div></div>
          </div>
          <div class="pronun-detail-line">Bạn vừa đọc: <strong>"${APP.escapeHtml(r.transcript || "(không rõ)")}"</strong></div>
          <div class="pronun-detail-line" style="margin-top:4px;">Đối chiếu: ${breakdown}</div>
        </div>
      `;
    }
    return "";
  }

  function syncPronunButtons() {
    mainContentMount.querySelectorAll(".audio-mic-btn").forEach((btn) => {
      const isThis = recordingId !== null && btn.dataset.pronunId === recordingId;
      btn.classList.toggle("is-recording", isThis);
      btn.setAttribute("aria-pressed", String(isThis));
      btn.innerHTML = `${isThis ? STOP_REC_ICON : MIC_ICON}<span>${isThis ? "Đang nghe..." : "Đọc"}</span>`;
    });
  }

  function updatePronunSlot(id) {
    for (const slot of mainContentMount.querySelectorAll(".pronun-panel-slot")) {
      if (slot.dataset.pronunPanel === id) {
        slot.innerHTML = renderPronunPanelHtml(id);
        break;
      }
    }
    syncPronunButtons();
  }

  function stopPronun(keepResult) {
    if (recTimerId !== null) {
      clearTimeout(recTimerId);
      recTimerId = null;
    }
    const prevId = recordingId;
    recordingId = null;
    const rec = activeRec;
    activeRec = null;
    if (rec) {
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.stop();
      } catch (_) {}
    }
    if (prevId && !keepResult) {
      const cur = pronunMap.get(prevId);
      if (cur && cur.status === "listening") pronunMap.delete(prevId);
      updatePronunSlot(prevId);
    } else {
      syncPronunButtons();
    }
  }

  function startPronun(id, targetText) {
    stopLoop(true);
    stopPodcast(true);
    if (!SpeechRecognitionCtor) {
      pronunMap.set(id, {
        status: "error",
        targetText,
        error: "Trình duyệt chưa hỗ trợ nhận diện giọng nói. Hãy mở bằng Chrome hoặc Edge."
      });
      updatePronunSlot(id);
      return;
    }
    stopPronun(false);
    recordingId = id;
    pronunMap.set(id, { status: "listening", targetText, interim: "" });
    updatePronunSlot(id);

    let finalized = false;
    const rec = new SpeechRecognitionCtor();
    activeRec = rec;
    rec.lang = pronunLang;
    rec.interimResults = true;
    rec.continuous = false;

    recTimerId = setTimeout(() => {
      if (activeRec === rec && !finalized) {
        try {
          rec.stop();
        } catch (_) {}
      }
    }, 12000);

    rec.onresult = (ev) => {
      if (activeRec !== rec) return;
      const res = ev.results[ev.results.length - 1];
      if (!res) return;
      const transcript = res[0] ? String(res[0].transcript || "").trim() : "";
      if (!res.isFinal) {
        const cur = pronunMap.get(id);
        if (cur && cur.status === "listening") {
          cur.interim = transcript;
          updatePronunSlot(id);
        }
        return;
      }
      finalized = true;
      pronunMap.set(id, {
        status: "result",
        targetText,
        result: evaluateSentence(targetText, transcript)
      });
      stopPronun(true);
      updatePronunSlot(id);
    };

    rec.onerror = (ev) => {
      if (activeRec !== rec) return;
      finalized = true;
      const code = ev && ev.error ? ev.error : "";
      const msg =
        code === "not-allowed"
          ? "Chưa cấp quyền Micro — hãy bật quyền Micro trên trình duyệt."
          : code === "no-speech"
            ? "Chưa nghe thấy giọng nói — bấm Đọc lại và nói rõ hơn nhé!"
            : "Không thể nhận diện giọng nói. Vui lòng thử lại!";
      pronunMap.set(id, { status: "error", targetText, error: msg });
      stopPronun(true);
      updatePronunSlot(id);
    };

    rec.onend = () => {
      if (activeRec !== rec || finalized) return;
      const cur = pronunMap.get(id);
      if (cur && cur.status === "listening" && cur.interim) {
        pronunMap.set(id, {
          status: "result",
          targetText,
          result: evaluateSentence(targetText, cur.interim)
        });
      } else {
        pronunMap.set(id, {
          status: "error",
          targetText,
          error: "Chưa nghe thấy giọng nói — hãy bấm thử lại nhé!"
        });
      }
      stopPronun(true);
      updatePronunSlot(id);
    };

    try {
      rec.start();
    } catch (_) {
      pronunMap.set(id, { status: "error", targetText, error: "Không khởi động được Micro." });
      stopPronun(true);
      updatePronunSlot(id);
    }
  }

  /* ========================================================================
     Filtering & Temp Queue Sync
     ======================================================================== */
  function getScopeMeta() {
    if (activeScope === "all") {
      return {
        eyebrow: "Starter • 300 câu giao tiếp tự nhiên",
        title: "Tất cả 300 mẫu câu Starter",
        desc: "Các câu giao tiếp ngắn, tự nhiên như người bản xứ cho cả đời sống hằng ngày lẫn công việc — giúp người mới vượt qua cách nói sách giáo khoa khô cứng."
      };
    }
    if (activeScope === "daily") {
      return {
        eyebrow: "Starter • Giao tiếp hằng ngày",
        title: "150 mẫu câu Giao tiếp hằng ngày",
        desc: "Chào hỏi, báo bận, hẹn lịch, nêu ý kiến, cảm xúc, nhờ vả và ăn uống mua sắm."
      };
    }
    if (activeScope === "work") {
      return {
        eyebrow: "Starter • Môi trường công việc",
        title: "150 mẫu câu Môi trường công việc",
        desc: "Báo tiến độ, họp hành, nhắc việc khéo, xử lý sự cố, góp ý khen ngợi và chat/email công sở."
      };
    }
    if (activeScope === "favorites") {
      return {
        eyebrow: "Starter • Đã lưu",
        title: "Mẫu câu yêu thích đã lưu",
        desc: "Các mẫu câu bạn đã đánh dấu sao để ôn tập thường xuyên."
      };
    }
    if (activeScope === "unmastered") {
      return {
        eyebrow: "Starter • Cần luyện thêm",
        title: "Mẫu câu chưa thuộc",
        desc: "Tập trung luyện các câu bạn chưa đánh dấu thuộc."
      };
    }
    const topic = TOPICS.find((t) => t.id === activeScope) || TOPICS[0];
    return {
      eyebrow: topic.group === "work" ? "Môi trường công việc" : "Giao tiếp hằng ngày",
      title: topic.title,
      desc: topic.subtitle
    };
  }

  function getFilteredPhrases() {
    let list;
    if (activeScope === "all") list = ALL_PHRASES;
    else if (activeScope === "daily") list = ALL_PHRASES.filter((p) => p.group === "daily");
    else if (activeScope === "work") list = ALL_PHRASES.filter((p) => p.group === "work");
    else if (activeScope === "favorites") list = ALL_PHRASES.filter((p) => favoritesSet.has(p.id));
    else if (activeScope === "unmastered") list = ALL_PHRASES.filter((p) => !masteredSet.has(p.id));
    else {
      const topic = TOPICS.find((t) => t.id === activeScope);
      list = topic ? topic.phrases : ALL_PHRASES;
    }

    if (isShuffled && shuffledIds.length > 0) {
      const byId = new Map(list.map((p) => [p.id, p]));
      const ordered = shuffledIds.map((id) => byId.get(id)).filter(Boolean);
      if (ordered.length === list.length) list = ordered;
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.en.toLowerCase().includes(q) ||
          p.vi.toLowerCase().includes(q) ||
          p.basic.toLowerCase().includes(q) ||
          p.note.toLowerCase().includes(q)
      );
    }
    return list;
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
    const badge = document.getElementById("starterTempCountBadge");
    if (badge) badge.textContent = String(queue.length);
    const link = document.getElementById("starterTempPodcastLink");
    if (link) link.classList.toggle("has-items", queue.length > 0);
  }

  window.addEventListener("focus", syncTempQueueUi);

  /* ========================================================================
     Rendering
     ======================================================================== */
  function renderSidebar() {
    const masteredCount = masteredSet.size;
    const total = ALL_PHRASES.length;
    const pct = Math.round((masteredCount / total) * 100);
    const unmasteredCount = total - masteredCount;

    const quickHtml = `
      <div style="padding: 6px 12px 10px; font-size: 12px; color: var(--color-text-secondary);">
        <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
          <span>Tiến độ Starter</span>
          <strong>${masteredCount}/${total} (${pct}%)</strong>
        </div>
        <div class="progress-track" style="height: 7px;">
          <div class="progress-bar" style="width:${pct}%;"></div>
        </div>
      </div>

      <button type="button" class="sidebar-activity-item${activeScope === "all" ? " is-active" : ""}" data-starter-scope="all">
        <span style="flex:1; min-width:0;"><strong>Tất cả mẫu câu</strong></span>
        <span class="starter-side-count">${total}</span>
      </button>
      <button type="button" class="sidebar-activity-item${activeScope === "favorites" ? " is-active" : ""}" data-starter-scope="favorites">
        <span style="flex:1; min-width:0;">&#9733; Đã lưu yêu thích</span>
        <span class="starter-side-count">${favoritesSet.size}</span>
      </button>
      <button type="button" class="sidebar-activity-item${activeScope === "unmastered" ? " is-active" : ""}" data-starter-scope="unmastered">
        <span style="flex:1; min-width:0;">Chưa thuộc</span>
        <span class="starter-side-count">${unmasteredCount}</span>
      </button>
    `;

    const groupsHtml = STARTER.GROUPS.map((grp) => {
      const grpTopics = TOPICS.filter((t) => t.group === grp.id);
      const grpTotal = grpTopics.reduce((s, t) => s + t.phrases.length, 0);
      const topicBtns = grpTopics
        .map((t) => {
          const doneInTopic = t.phrases.filter((p) => masteredSet.has(p.id)).length;
          return `
            <button type="button" class="sidebar-activity-item${activeScope === t.id ? " is-active" : ""}" data-starter-scope="${APP.escapeHtml(t.id)}">
              <span style="flex:1; min-width:0; line-height:1.35;">${APP.escapeHtml(t.title)}</span>
              <span class="starter-side-count">${doneInTopic}/${t.phrases.length}</span>
            </button>
          `;
        })
        .join("");
      return `
        <div class="starter-side-group">${APP.escapeHtml(grp.label)}</div>
        <button type="button" class="sidebar-activity-item${activeScope === grp.id ? " is-active" : ""}" data-starter-scope="${APP.escapeHtml(grp.id)}">
          <span style="flex:1; min-width:0;"><strong>Toàn bộ ${APP.escapeHtml(grp.label)}</strong></span>
          <span class="starter-side-count">${grpTotal}</span>
        </button>
        ${topicBtns}
      `;
    }).join("");

    starterSidebarList.innerHTML = quickHtml + groupsHtml;
  }

  function renderBreadcrumb() {
    const meta = getScopeMeta();
    document.title = `${meta.title} - Starter - BT TOEIC`;
    breadcrumbNav.innerHTML = `
      <a href="index.html" class="breadcrumb-link">${APP.escapeHtml(APP.DATA.course.title)}</a>
      <span class="breadcrumb-sep" aria-hidden="true">${APP.ICONS.caretRight}</span>
      <a href="starter.html" class="breadcrumb-link">Starter</a>
      <span class="breadcrumb-sep" aria-hidden="true">${APP.ICONS.caretRight}</span>
      <span class="breadcrumb-current">${APP.escapeHtml(meta.title)}</span>
    `;
  }

  function renderPhraseCard(p, tempIdSet) {
    const isFav = favoritesSet.has(p.id);
    const isDone = masteredSet.has(p.id);
    const isLooping = loopingId === p.id;
    const isRecording = recordingId === p.id;
    const tempId = APP.makeTempQueueId("starter", p.topicId, p.en);
    const isInTemp = tempIdSet.has(tempId);

    return `
      <article class="contentblock starter-card${isDone ? " is-mastered" : ""}">
        <div class="starter-card-top">
          <div class="starter-card-badges">
            <span class="starter-topic-tag${p.group === "work" ? " is-work" : ""}">${APP.escapeHtml(p.topicTitle)}</span>
            ${
              p.basic
                ? `<span class="starter-upgrade-pill" title="Cách nói tự nhiên thay thế cho câu cơ bản">Thay cho: <del>${APP.escapeHtml(p.basic)}</del></span>`
                : ""
            }
          </div>
          <div class="starter-card-status-btns">
            <button type="button" class="starter-flag-btn${isFav ? " is-fav" : ""}" data-toggle-fav="${APP.escapeHtml(p.id)}" title="Lưu yêu thích">
              <span>${isFav ? "&#9733; Đã lưu" : "&#9734; Lưu"}</span>
            </button>
            <button type="button" class="starter-flag-btn${isDone ? " is-done" : ""}" data-toggle-done="${APP.escapeHtml(p.id)}" title="Đánh dấu đã thuộc">
              <span>${isDone ? "&#10003; Đã thuộc" : "Đánh dấu thuộc"}</span>
            </button>
          </div>
        </div>

        <h2 class="starter-en-line">${APP.escapeHtml(p.en)}</h2>
        <div class="starter-vi-line${maskVi ? " is-masked" : ""}" title="${maskVi ? "Di chuột hoặc chạm để xem nghĩa" : ""}">${APP.escapeHtml(p.vi)}</div>
        ${p.note ? `<div class="starter-note-line">${APP.escapeHtml(p.note)}</div>` : ""}

        <div class="starter-audio-row">
          <button type="button" class="audio-btn" data-speak="${APP.escapeHtml(p.en)}" data-lang="en-GB" title="Nghe giọng Anh - Anh (UK)">
            ${APP.ICONS.speaker}<span>UK</span>
          </button>
          <button type="button" class="audio-btn" data-speak="${APP.escapeHtml(p.en)}" data-lang="en-US" title="Nghe giọng Anh - Mỹ (US)">
            ${APP.ICONS.speaker}<span>US</span>
          </button>
          <button type="button" class="audio-btn audio-loop-btn${isLooping ? " is-looping" : ""}" data-loop-id="${APP.escapeHtml(p.id)}" data-loop-text="${APP.escapeHtml(p.en)}" aria-pressed="${isLooping}">
            ${isLooping ? PAUSE_ICON : LOOP_ICON}<span>${isLooping ? "Tạm dừng" : "Lặp"}</span>
          </button>
          <button type="button" class="audio-btn audio-mic-btn${isRecording ? " is-recording" : ""}" data-pronun-id="${APP.escapeHtml(p.id)}" data-pronun-text="${APP.escapeHtml(p.en)}" aria-pressed="${isRecording}">
            ${isRecording ? STOP_REC_ICON : MIC_ICON}<span>${isRecording ? "Đang nghe..." : "Đọc"}</span>
          </button>
          <button type="button" class="audio-btn audio-temp-btn${isInTemp ? " is-in-temp" : ""}" data-temp-id="${APP.escapeHtml(tempId)}" data-phrase-id="${APP.escapeHtml(p.id)}" aria-pressed="${isInTemp}">
            ${isInTemp ? TEMP_ADDED_ICON : TEMP_ADD_ICON}<span>${isInTemp ? "Đã thêm tạm" : "Nghe tạm"}</span>
          </button>
        </div>

        <div class="pronun-panel-slot" data-pronun-panel="${APP.escapeHtml(p.id)}">${renderPronunPanelHtml(p.id)}</div>
      </article>
    `;
  }

  function renderMain() {
    const meta = getScopeMeta();
    const filtered = getFilteredPhrases();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const hasPaging = !searchQuery.trim() && filtered.length > PAGE_SIZE;

    let visible = filtered;
    if (hasPaging && pageFilter !== "all") {
      const pNum = Math.min(Math.max(parseInt(pageFilter, 10) || 1, 1), totalPages);
      visible = filtered.slice((pNum - 1) * PAGE_SIZE, pNum * PAGE_SIZE);
    }

    const pagerHtml = hasPaging
      ? `
        <div class="termlist-pager" role="group" aria-label="Phân trang mẫu câu">
          ${Array.from({ length: totalPages }, (_, i) => {
            const p = String(i + 1);
            const start = i * PAGE_SIZE + 1;
            const end = Math.min((i + 1) * PAGE_SIZE, filtered.length);
            return `<button type="button" class="pager-pill${pageFilter === p ? " is-active" : ""}" data-starter-page="${p}">Trang ${p} (${start}–${end})</button>`;
          }).join("")}
          <button type="button" class="pager-pill${pageFilter === "all" ? " is-active" : ""}" data-starter-page="all">Tất cả (${filtered.length})</button>
        </div>
      `
      : "";

    const tempQueue = APP.loadTempPodcastQueue();
    const tempIdSet = new Set(tempQueue.map((x) => x.id));

    mainContentMount.innerHTML = `
      <div class="contentblock starter-hero-banner">
        <div class="starter-hero-eyebrow">${APP.escapeHtml(meta.eyebrow)}</div>
        <h1 class="starter-hero-title">${APP.escapeHtml(meta.title)}</h1>
        <p class="starter-hero-desc">${APP.escapeHtml(meta.desc)}</p>

        <div class="flashcard-play-wrap" style="padding-top: 14px; margin-bottom: 0;">
          <button type="button" class="btn btn-podcast-launch" id="starterPodcastToggleBtn">
            ${HEADPHONES_ICON}
            <span>Nghe thụ động mục này</span>
          </button>
          <a href="podcast.html?list=temp" class="btn btn-temp-podcast${tempQueue.length > 0 ? " has-items" : ""}" id="starterTempPodcastLink" title="Mở danh sách nghe thụ động tạm thời">
            ${HEADPHONES_ICON}
            <span>Nghe tạm</span>
            <span class="temp-count-badge" id="starterTempCountBadge">${tempQueue.length}</span>
          </a>
          <button type="button" class="btn btn-outline" id="starterToggleMaskBtn" style="height:42px;">
            ${maskVi ? "Hiện nghĩa tiếng Việt" : "Làm mờ nghĩa để tự nhớ"}
          </button>
        </div>
        <div class="sw-podcast-bar" id="starterPodcastBar" hidden></div>
      </div>

      <div class="flashcard-toolbar">
        <button type="button" class="shuffle-link-btn" id="starterShuffleBtn">
          ${APP.ICONS.shuffle}
          <span>${isShuffled ? "Đang xáo trộn (Bấm về thứ tự gốc)" : "Xáo trộn ngẫu nhiên"}</span>
        </button>

        <input
          type="text"
          class="termlist-filter-input"
          id="starterSearchInput"
          placeholder="Tìm theo câu tiếng Anh, tiếng Việt hoặc câu cơ bản..."
          value="${APP.escapeHtml(searchQuery)}"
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
        <div class="termlist-count">Đang hiển thị <strong>${filtered.length}</strong> mẫu câu</div>
        ${pagerHtml}
      </div>

      <section aria-label="Danh sách mẫu câu Starter">
        ${
          visible.length > 0
            ? visible.map((p) => renderPhraseCard(p, tempIdSet)).join("")
            : `<div class="contentblock empty-state"><h3>Chưa có mẫu câu nào</h3><p>${
                searchQuery.trim()
                  ? `Không tìm thấy câu khớp với "${APP.escapeHtml(searchQuery.trim())}".`
                  : "Hãy chọn chủ đề khác hoặc đánh dấu lưu các câu bạn yêu thích nhé."
              }</p></div>`
        }
      </section>

      ${hasPaging ? `<div class="termlist-meta-row" style="justify-content:center; margin-top: 8px;">${pagerHtml}</div>` : ""}
    `;

    updatePodcastBarUi();

    const searchInput = document.getElementById("starterSearchInput");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        searchQuery = e.target.value;
        const pos = e.target.selectionStart;
        renderMain();
        const refreshed = document.getElementById("starterSearchInput");
        if (refreshed) {
          refreshed.focus();
          if (typeof pos === "number") refreshed.setSelectionRange(pos, pos);
        }
      });
    }
  }

  function renderAll() {
    renderSidebar();
    renderBreadcrumb();
    renderMain();
  }

  function switchScope(nextScope) {
    stopLoop(true);
    stopPodcast(true);
    stopPronun(false);
    activeScope = nextScope;
    searchQuery = "";
    pageFilter = "1";
    isShuffled = false;
    shuffledIds = [];
    podcastIndex = 0;
    try {
      const url = new URL(window.location.href);
      if (activeScope === "all") url.searchParams.delete("topic");
      else url.searchParams.set("topic", activeScope);
      window.history.replaceState({}, "", url.pathname + url.search);
    } catch (_) {}
    renderAll();
    if (mainScrollArea) mainScrollArea.scrollTop = 0;
  }

  /* ========================================================================
     Event Delegation
     ======================================================================== */
  starterSidebarList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-starter-scope]");
    if (!btn) return;
    switchScope(btn.dataset.starterScope);
    const wrapper = document.getElementById("learnCourseWrapper");
    if (wrapper) wrapper.classList.remove("is-mobile-open");
  });

  mainContentMount.addEventListener("click", (e) => {
    if (e.target.closest("#starterPodcastToggleBtn")) {
      if (podcastPlaying) stopPodcast(true);
      else startPodcast();
      return;
    }
    if (e.target.closest("#starterPodStopBtn")) {
      stopPodcast(true);
      return;
    }
    if (e.target.closest("#starterPodPrevBtn")) {
      if (podcastPlaying) playPodcastAt(podcastIndex - 1);
      return;
    }
    if (e.target.closest("#starterPodNextBtn")) {
      if (podcastPlaying) playPodcastAt(podcastIndex + 1);
      return;
    }
    if (e.target.closest("#starterToggleMaskBtn")) {
      maskVi = !maskVi;
      renderMain();
      return;
    }
    if (e.target.closest("#starterShuffleBtn")) {
      isShuffled = !isShuffled;
      if (isShuffled) {
        const ids = getFilteredPhrases().map((p) => p.id);
        for (let i = ids.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [ids[i], ids[j]] = [ids[j], ids[i]];
        }
        shuffledIds = ids;
      } else {
        shuffledIds = [];
      }
      pageFilter = "1";
      renderMain();
      return;
    }

    const pagePill = e.target.closest("[data-starter-page]");
    if (pagePill) {
      pageFilter = pagePill.dataset.starterPage;
      renderMain();
      if (mainScrollArea) mainScrollArea.scrollTop = 0;
      return;
    }

    const favBtn = e.target.closest("[data-toggle-fav]");
    if (favBtn) {
      const id = favBtn.dataset.toggleFav;
      if (favoritesSet.has(id)) {
        favoritesSet.delete(id);
        APP.showToast("Đã bỏ khỏi mục yêu thích");
      } else {
        favoritesSet.add(id);
        APP.showToast("Đã lưu vào mục yêu thích");
      }
      saveIdSet(FAVORITES_KEY, favoritesSet);
      const scrollY = mainScrollArea ? mainScrollArea.scrollTop : 0;
      renderSidebar();
      renderMain();
      if (mainScrollArea) mainScrollArea.scrollTop = scrollY;
      return;
    }

    const doneBtn = e.target.closest("[data-toggle-done]");
    if (doneBtn) {
      const id = doneBtn.dataset.toggleDone;
      if (masteredSet.has(id)) {
        masteredSet.delete(id);
      } else {
        masteredSet.add(id);
      }
      saveIdSet(MASTERED_KEY, masteredSet);
      const scrollY = mainScrollArea ? mainScrollArea.scrollTop : 0;
      renderSidebar();
      renderMain();
      if (mainScrollArea) mainScrollArea.scrollTop = scrollY;
      return;
    }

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

    const micBtn = e.target.closest(".audio-mic-btn");
    if (micBtn) {
      e.stopPropagation();
      const id = micBtn.dataset.pronunId;
      if (recordingId === id) stopPronun(false);
      else startPronun(id, micBtn.dataset.pronunText);
      return;
    }
    const stopBtn = e.target.closest("[data-pronun-stop]");
    if (stopBtn) {
      stopPronun(false);
      return;
    }
    const retryBtn = e.target.closest("[data-pronun-retry]");
    if (retryBtn) {
      startPronun(retryBtn.dataset.pronunRetry, retryBtn.dataset.pronunText);
      return;
    }
    const closeBtn = e.target.closest("[data-pronun-close]");
    if (closeBtn) {
      const id = closeBtn.dataset.pronunClose;
      if (recordingId === id) stopPronun(false);
      pronunMap.delete(id);
      updatePronunSlot(id);
      return;
    }

    const loopBtn = e.target.closest(".audio-loop-btn");
    if (loopBtn) {
      e.stopPropagation();
      const id = loopBtn.dataset.loopId;
      if (loopingId === id) stopLoop(true);
      else startLoop(id, loopBtn.dataset.loopText);
      return;
    }

    const tempBtn = e.target.closest(".audio-temp-btn");
    if (tempBtn) {
      e.stopPropagation();
      const phrase = ALL_PHRASES.find((x) => x.id === tempBtn.dataset.phraseId);
      if (!phrase) return;
      const tempId = APP.makeTempQueueId("starter", phrase.topicId, phrase.en);
      const res = APP.toggleTempPodcastItem({
        id: tempId,
        source: "starter",
        sourceLabel: `Starter • ${phrase.topicTitle}`,
        topicId: phrase.topicId,
        word: phrase.en,
        pos: "",
        phonetic: phrase.basic ? `Thay cho: ${phrase.basic}` : "",
        meaning: phrase.vi,
        examples: phrase.note ? [phrase.note] : [],
        image: ""
      });
      syncTempQueueUi();
      APP.showToast(
        res.added
          ? `Đã thêm vào Nghe tạm (${res.count} mục)`
          : `Đã bỏ khỏi Nghe tạm (${res.count} mục)`
      );
      return;
    }

    if (e.target.closest("[data-speak]")) {
      stopPronun(false);
      stopPodcast(false);
      if (loopingId !== null) stopLoop(false);
    }
  });

  window.addEventListener("pagehide", () => {
    stopLoop(true);
    stopPodcast(true);
    stopPronun(false);
  });
  window.addEventListener("beforeunload", () => {
    stopLoop(true);
    stopPodcast(true);
    stopPronun(false);
  });

  renderAll();
})();
