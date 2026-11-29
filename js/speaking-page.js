/* speaking.html — 30s Speaking Reflex Studio (Q&A + Voice Playback + Live Transcript + Fluency Metrics) */
(function () {
  "use strict";

  const APP = window.BT_TOEIC_APP;
  const SP_DATA = window.BT_TOEIC_SPEAKING_DATA;
  const JSON_DB = window.BT_TOEIC_JSON_DB;
  const IS_ADMIN = Boolean(window.BT_TOEIC_AUTH && window.BT_TOEIC_AUTH.isAdmin && window.BT_TOEIC_AUTH.isAdmin());
  const SETTINGS_KEY = "bt_toeic_speaking_settings_v1";
  const HISTORY_KEY = "bt_toeic_speaking_history_v1";
  const CUSTOM_PROMPTS_KEY = "bt_toeic_speaking_custom_v1";
  const CUSTOM_CATS_KEY = "bt_toeic_speaking_custom_cats_v1";
  const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const CAT_COLORS = [
    "#6366f1",
    "#4f46e5",
    "#10b981",
    "#0ea5e9",
    "#f59e0b",
    "#ec4899",
    "#8b5cf6",
    "#ef4444"
  ];

  const spStore = JSON_DB
    ? JSON_DB.createStore({
        name: "speaking-custom",
        localKey: "bt_toeic_db_speaking-custom_v1",
        normalize: (raw) => {
          const obj = raw && typeof raw === "object" ? raw : {};
          return {
            version: 1,
            updatedAt: obj.updatedAt || new Date().toISOString(),
            customCategories: Array.isArray(obj.customCategories) ? obj.customCategories : [],
            customPrompts: Array.isArray(obj.customPrompts) ? obj.customPrompts : [],
            history: Array.isArray(obj.history) ? obj.history : []
          };
        }
      })
    : null;

  async function persistSpeakingJson() {
    saveJson(CUSTOM_CATS_KEY, state.customCategories);
    saveJson(CUSTOM_PROMPTS_KEY, state.customPrompts);
    saveJson(HISTORY_KEY, state.history);
    if (spStore) {
      await spStore.save({
        version: 1,
        customCategories: state.customCategories,
        customPrompts: state.customPrompts,
        history: state.history
      });
    }
  }

  const DEFAULT_SETTINGS = {
    prepSec: 10, // 0 | 5 | 10 | 15
    speakSec: 30, // 30 | 45 | 60
    lang: "en-US", // "en-US" | "en-GB"
    autoReadQ: true
  };

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    } catch (_) {
      /* ignore */
    }
    return fallback;
  }

  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {
      /* ignore */
    }
  }

  const state = {
    settings: { ...DEFAULT_SETTINGS, ...(loadJson(SETTINGS_KEY, {}) || {}) },
    customCategories: Array.isArray(loadJson(CUSTOM_CATS_KEY, [])) ? loadJson(CUSTOM_CATS_KEY, []) : [],
    customPrompts: Array.isArray(loadJson(CUSTOM_PROMPTS_KEY, [])) ? loadJson(CUSTOM_PROMPTS_KEY, []) : [],
    history: Array.isArray(loadJson(HISTORY_KEY, [])) ? loadJson(HISTORY_KEY, []) : [],
    activeCategoryId: APP.getQueryParam("cat", "all"),
    activeSubTag: "all",
    promptSearch: "",
    activePromptId: SP_DATA.prompts[0] ? SP_DATA.prompts[0].id : "",
    showViHint: false,
    showSample: false,
    bottomTab: "prompts", // "prompts" | "history"
    selectedCatColor: CAT_COLORS[0],
    phase: "idle", // "idle" | "prep" | "recording" | "review"
    remainingSec: 0,
    totalPhaseSec: 0,
    finalTranscript: "",
    interimTranscript: "",
    confidences: [],
    lastResult: null,
    errorMessage: "",
    sessionAudioUrls: new Map() // historyId -> blobUrl
  };

  /* Runtime handles */
  let phaseTimerId = null;
  let recordStartedAt = 0;
  let mediaStream = null;
  let mediaRecorder = null;
  let recordedChunks = [];
  let audioCtx = null;
  let analyser = null;
  let waveRafId = null;
  let recognition = null;
  let isStoppingRecording = false;
  let currentAudioBlobUrl = "";

  /* DOM Refs */
  const speakingSidebarList = document.getElementById("speakingSidebarList");
  const spSidebarManageCatsBtn = document.getElementById("spSidebarManageCatsBtn");
  const breadcrumbNav = document.getElementById("breadcrumbNav");
  const mainContentMount = document.getElementById("mainContentMount");
  const customPromptModal = document.getElementById("customPromptModal");
  const customPromptForm = document.getElementById("customPromptForm");
  const customPromptCloseBtn = document.getElementById("customPromptCloseBtn");
  const customPromptCancelBtn = document.getElementById("customPromptCancelBtn");
  const cpQuestionInput = document.getElementById("cpQuestionInput");
  const cpHintInput = document.getElementById("cpHintInput");
  const cpCategorySelect = document.getElementById("cpCategorySelect");
  const cpLevelSelect = document.getElementById("cpLevelSelect");
  const cpKeywordsInput = document.getElementById("cpKeywordsInput");
  const cpSampleInput = document.getElementById("cpSampleInput");

  /* Category Manager Modal Refs */
  const spCategoryModal = document.getElementById("spCategoryModal");
  const spCatModalCloseBtn = document.getElementById("spCatModalCloseBtn");
  const spCatModalDoneBtn = document.getElementById("spCatModalDoneBtn");
  const spCategoryForm = document.getElementById("spCategoryForm");
  const spCatNameInput = document.getElementById("spCatNameInput");
  const spCatDescInput = document.getElementById("spCatDescInput");
  const spCatSwatches = document.getElementById("spCatSwatches");
  const spCatManageList = document.getElementById("spCatManageList");

  APP.initSharedShell();

  /* ========================================================================
     Prompt Helpers & Fluency Analyzer
     ======================================================================== */
  function getAllCategories() {
    return [...SP_DATA.categories, ...state.customCategories];
  }

  function getAllPrompts() {
    return [...state.customPrompts, ...SP_DATA.prompts];
  }

  function getCategoryPrompts(catId) {
    const all = getAllPrompts();
    if (!catId || catId === "all") return all;
    return all.filter((p) => p.categoryId === catId);
  }

  function getAvailableSubTags(catId) {
    const list = getCategoryPrompts(catId);
    const seen = new Set();
    const tags = [];
    for (const p of list) {
      if (p.tag && !seen.has(p.tag)) {
        seen.add(p.tag);
        tags.push(p.tag);
      }
    }
    return tags;
  }

  function getFilteredPrompts() {
    let list = getCategoryPrompts(state.activeCategoryId);
    if (state.activeSubTag !== "all") {
      list = list.filter((p) => p.tag === state.activeSubTag);
    }
    const q = state.promptSearch.trim().toLowerCase();
    if (q) {
      list = list.filter((p) => {
        const hay = `${p.question} ${p.viHint || ""} ${p.tag || ""} ${(p.keywords || []).join(" ")}`.toLowerCase();
        return hay.includes(q);
      });
    }
    return list;
  }

  function getActivePrompt() {
    const all = getAllPrompts();
    return all.find((p) => p.id === state.activePromptId) || getFilteredPrompts()[0] || all[0];
  }

  function getCategoryById(id) {
    return getAllCategories().find((c) => c.id === id) || SP_DATA.categories[0];
  }

  function syncUrlCat() {
    try {
      const url = new URL(window.location.href);
      if (state.activeCategoryId && state.activeCategoryId !== "all") {
        url.searchParams.set("cat", state.activeCategoryId);
      } else {
        url.searchParams.delete("cat");
      }
      window.history.replaceState({}, "", url.pathname + url.search);
    } catch (_) {}
  }

  function slugifyCat(name) {
    return (
      String(name || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/gi, "d")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || `cat-${Date.now().toString(36)}`
    );
  }

  function countWords(text) {
    const cleaned = String(text || "").trim();
    if (!cleaned) return 0;
    return cleaned.split(/\s+/).filter(Boolean).length;
  }

  function analyzeSpeakingResult(transcript, durationSec, confidences, keywords) {
    const cleanText = String(transcript || "").replace(/\s+/g, " ").trim();
    const words = cleanText ? cleanText.split(" ").filter(Boolean) : [];
    const wordCount = words.length;
    const safeSec = Math.max(1, Math.round(durationSec));
    const wpm = wordCount > 0 ? Math.round((wordCount / safeSec) * 60) : 0;

    let paceLabel = "Chưa có dữ liệu";
    if (wordCount > 0) {
      if (wpm < 85) paceLabel = "Chậm & thận trọng";
      else if (wpm <= 145) paceLabel = "Tốc độ tự nhiên, rất tốt";
      else paceLabel = "Nhanh & lưu loát";
    }

    const validConfs = (Array.isArray(confidences) ? confidences : []).filter(
      (c) => typeof c === "number" && c > 0
    );
    const clarityPct =
      validConfs.length > 0
        ? Math.round((validConfs.reduce((a, b) => a + b, 0) / validConfs.length) * 100)
        : wordCount > 0
          ? 85
          : 0;

    const lower = cleanText.toLowerCase();
    const fillerMatches = lower.match(/\b(um+|uh+|er+|hmm+|you know)\b/gi) || [];
    const fillerCount = fillerMatches.length;

    const usedKeywords = (Array.isArray(keywords) ? keywords : []).filter((kw) => {
      const k = String(kw || "").trim().toLowerCase();
      return k && lower.includes(k);
    });

    let coachingTip = "";
    if (wordCount === 0) {
      coachingTip =
        "Chưa nhận diện được chữ nói ra. Hãy kiểm tra Micro, nói to hơn hoặc nghe lại bản ghi âm bên trên.";
    } else if (wordCount < 20) {
      coachingTip =
        "Câu trả lời hơi ngắn. Thử mở rộng thêm 1 ví dụ cụ thể (For example…) và lý do (Because…) nhé!";
    } else if (fillerCount >= 3) {
      coachingTip = `Bạn dùng khá nhiều từ đệm (${fillerCount} lần). Khi bí ý, thử ngưng 1 giây thay vì "um/uh".`;
    } else if (wpm >= 90 && wpm <= 150 && usedKeywords.length > 0) {
      coachingTip =
        "Nhịp nói tự nhiên và có áp dụng cụm từ gợi ý rất tốt! Nghe lại bản ghi để tự kiểm tra ngữ điệu cuối câu nhé.";
    } else {
      coachingTip =
        "Phản xạ tốt! Hãy nghe lại bản ghi âm của chính mình và so sánh với Câu trả lời mẫu để học thêm cách nối câu.";
    }

    return {
      transcript: cleanText,
      wordCount,
      durationSec: safeSec,
      wpm,
      paceLabel,
      clarityPct,
      fillerCount,
      usedKeywords,
      coachingTip
    };
  }

  function highlightTranscriptKeywords(transcript, keywords) {
    let html = APP.escapeHtml(transcript);
    const list = (Array.isArray(keywords) ? keywords : [])
      .map((k) => String(k || "").trim())
      .filter(Boolean)
      .sort((a, b) => b.length - a.length);

    for (const kw of list) {
      const escapedKw = APP.escapeHtml(kw).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`(${escapedKw})`, "gi");
      html = html.replace(re, `<span class="sp-hl-kw">$1</span>`);
    }
    return html;
  }

  /* Gentle Web Audio Cue Beep */
  function playCueBeep(freq, durationMs) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq || 660;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      setTimeout(() => {
        try {
          osc.stop();
          ctx.close();
        } catch (_) {}
      }, durationMs || 140);
    } catch (_) {
      /* ignore */
    }
  }

  /* ========================================================================
     Cleanup & Recording Engine (MediaRecorder + Analyser + SpeechRecognition)
     ======================================================================== */
  function stopAllTimersAndAudio() {
    if (phaseTimerId !== null) {
      clearInterval(phaseTimerId);
      phaseTimerId = null;
    }
    if (waveRafId !== null) {
      cancelAnimationFrame(waveRafId);
      waveRafId = null;
    }
    if (recognition) {
      try {
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        recognition.stop();
      } catch (_) {}
      recognition = null;
    }
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      try {
        mediaRecorder.ondataavailable = null;
        mediaRecorder.onstop = null;
        mediaRecorder.stop();
      } catch (_) {}
    }
    mediaRecorder = null;
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch (_) {}
      });
      mediaStream = null;
    }
    if (audioCtx) {
      try {
        audioCtx.close();
      } catch (_) {}
      audioCtx = null;
      analyser = null;
    }
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }

  function startPrepFlow() {
    const prompt = getActivePrompt();
    if (!prompt) return;
    stopAllTimersAndAudio();
    state.errorMessage = "";
    state.lastResult = null;
    state.finalTranscript = "";
    state.interimTranscript = "";
    state.confidences = [];

    if (state.settings.autoReadQ) {
      APP.speakText(prompt.question, state.settings.lang);
    }

    const prepSec = Number(state.settings.prepSec) || 0;
    if (prepSec <= 0) {
      beginRecording();
      return;
    }

    state.phase = "prep";
    state.totalPhaseSec = prepSec;
    state.remainingSec = prepSec;
    renderStudioCardOnly();

    phaseTimerId = setInterval(() => {
      state.remainingSec--;
      if (state.remainingSec <= 3 && state.remainingSec > 0) {
        playCueBeep(520, 90);
      }
      if (state.remainingSec <= 0) {
        clearInterval(phaseTimerId);
        phaseTimerId = null;
        beginRecording();
        return;
      }
      updateTimerDomOnly();
    }, 1000);
  }

  function startWaveformLoop() {
    if (!analyser) return;
    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    function tick() {
      if (state.phase !== "recording" || !analyser) return;
      analyser.getByteFrequencyData(dataArray);
      const bars = document.querySelectorAll("#spWaveBars .sp-wave-bar");
      if (bars.length > 0) {
        const step = Math.max(1, Math.floor(dataArray.length / (bars.length + 2)));
        bars.forEach((bar, i) => {
          const val = dataArray[i * step] || 0;
          const h = Math.max(6, Math.round((val / 255) * 40));
          bar.style.height = `${h}px`;
        });
      }
      waveRafId = requestAnimationFrame(tick);
    }
    tick();
  }

  function startSpeechRecognitionLoop() {
    if (!SpeechRecognitionCtor) return;
    function launch() {
      if (state.phase !== "recording" || isStoppingRecording) return;
      const rec = new SpeechRecognitionCtor();
      recognition = rec;
      rec.lang = state.settings.lang;
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onresult = (event) => {
        if (state.phase !== "recording") return;
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0] ? String(res[0].transcript || "").trim() : "";
          if (res.isFinal) {
            if (text) {
              state.finalTranscript = (state.finalTranscript + " " + text).trim();
              if (res[0] && typeof res[0].confidence === "number" && res[0].confidence > 0) {
                state.confidences.push(res[0].confidence);
              }
            }
          } else {
            interim += (interim ? " " : "") + text;
          }
        }
        state.interimTranscript = interim;
        updateLiveTranscriptDomOnly();
      };

      rec.onerror = (ev) => {
        if (ev && (ev.error === "not-allowed" || ev.error === "service-not-allowed")) {
          recognition = null;
        }
      };

      rec.onend = () => {
        if (state.phase === "recording" && !isStoppingRecording && recognition === rec) {
          try {
            launch();
          } catch (_) {}
        }
      };

      try {
        rec.start();
      } catch (_) {}
    }
    launch();
  }

  async function beginRecording() {
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    if (phaseTimerId !== null) {
      clearInterval(phaseTimerId);
      phaseTimerId = null;
    }

    isStoppingRecording = false;
    recordedChunks = [];
    state.finalTranscript = "";
    state.interimTranscript = "";
    state.confidences = [];
    state.errorMessage = "";

    // Request microphone access for real voice recording & waveform
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (err) {
        state.phase = "idle";
        state.errorMessage =
          "Không truy cập được Micro. Vui lòng cấp quyền Micro trên trình duyệt (chạy qua localhost hoặc HTTPS) rồi thử lại.";
        renderStudioCardOnly();
        return;
      }
    } else if (!SpeechRecognitionCtor) {
      state.phase = "idle";
      state.errorMessage =
        "Trình duyệt này không hỗ trợ ghi âm Micro. Vui lòng mở bằng Chrome hoặc Edge.";
      renderStudioCardOnly();
      return;
    }

    playCueBeep(880, 150);

    // Setup AudioContext waveform analyser
    if (mediaStream) {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) {
          audioCtx = new Ctx();
          const source = audioCtx.createMediaStreamSource(mediaStream);
          analyser = audioCtx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
        }
      } catch (_) {}

      // Setup MediaRecorder
      if (typeof window.MediaRecorder !== "undefined") {
        try {
          const mimeCandidates = [
            "audio/webm;codecs=opus",
            "audio/webm",
            "audio/mp4",
            "audio/ogg"
          ];
          const chosenMime = mimeCandidates.find(
            (m) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)
          );
          mediaRecorder = chosenMime
            ? new MediaRecorder(mediaStream, { mimeType: chosenMime })
            : new MediaRecorder(mediaStream);

          mediaRecorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data);
          };
          mediaRecorder.start(250);
        } catch (_) {
          mediaRecorder = null;
        }
      }
    }

    const speakSec = Number(state.settings.speakSec) || 30;
    state.phase = "recording";
    state.totalPhaseSec = speakSec;
    state.remainingSec = speakSec;
    recordStartedAt = Date.now();
    renderStudioCardOnly();

    startWaveformLoop();
    startSpeechRecognitionLoop();

    phaseTimerId = setInterval(() => {
      state.remainingSec--;
      if (state.remainingSec <= 3 && state.remainingSec > 0) {
        playCueBeep(560, 80);
      }
      if (state.remainingSec <= 0) {
        finishRecording();
        return;
      }
      updateTimerDomOnly();
    }, 1000);
  }

  function finishRecording() {
    if (isStoppingRecording || state.phase !== "recording") return;
    isStoppingRecording = true;
    playCueBeep(440, 160);

    if (phaseTimerId !== null) {
      clearInterval(phaseTimerId);
      phaseTimerId = null;
    }
    if (waveRafId !== null) {
      cancelAnimationFrame(waveRafId);
      waveRafId = null;
    }

    const elapsedSec = Math.max(1, (Date.now() - recordStartedAt) / 1000);
    const combinedTranscript = (state.finalTranscript + " " + state.interimTranscript)
      .replace(/\s+/g, " ")
      .trim();

    if (recognition) {
      try {
        recognition.onend = null;
        recognition.stop();
      } catch (_) {}
      recognition = null;
    }

    const finalizeWithBlob = (blob) => {
      if (mediaStream) {
        mediaStream.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch (_) {}
        });
        mediaStream = null;
      }
      if (audioCtx) {
        try {
          audioCtx.close();
        } catch (_) {}
        audioCtx = null;
        analyser = null;
      }

      const prompt = getActivePrompt();
      const metrics = analyzeSpeakingResult(
        combinedTranscript,
        elapsedSec,
        state.confidences,
        prompt ? prompt.keywords : []
      );

      let audioUrl = "";
      if (blob && blob.size > 0) {
        audioUrl = URL.createObjectURL(blob);
        currentAudioBlobUrl = audioUrl;
      }

      const recordId = `hist_${Date.now().toString(36)}`;
      if (audioUrl) state.sessionAudioUrls.set(recordId, audioUrl);

      const historyEntry = {
        id: recordId,
        promptId: prompt ? prompt.id : "",
        question: prompt ? prompt.question : "",
        categoryId: prompt ? prompt.categoryId : "",
        createdAt: new Date().toISOString(),
        ...metrics
      };

      state.history.unshift(historyEntry);
      if (state.history.length > 50) state.history = state.history.slice(0, 50);
      persistSpeakingJson();

      state.lastResult = {
        ...historyEntry,
        audioUrl,
        hasSpeechApi: Boolean(SpeechRecognitionCtor)
      };
      state.phase = "review";
      isStoppingRecording = false;
      renderAll();
    };

    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      const rec = mediaRecorder;
      mediaRecorder = null;
      rec.onstop = () => {
        const mime = rec.mimeType || "audio/webm";
        const blob = recordedChunks.length > 0 ? new Blob(recordedChunks, { type: mime }) : null;
        finalizeWithBlob(blob);
      };
      try {
        rec.stop();
      } catch (_) {
        finalizeWithBlob(null);
      }
    } else {
      finalizeWithBlob(null);
    }
  }

  function cancelSession() {
    isStoppingRecording = false;
    stopAllTimersAndAudio();
    state.phase = "idle";
    state.errorMessage = "";
    renderStudioCardOnly();
  }

  /* ========================================================================
     Rendering
     ======================================================================== */
  function formatTimeSec(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem < 10 ? "0" : ""}${rem}`;
  }

  function formatDateTime(iso) {
    try {
      const d = new Date(iso);
      return d.toLocaleString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit"
      });
    } catch (_) {
      return "";
    }
  }

  function renderSidebar() {
    if (!speakingSidebarList) return;
    const allPrompts = getAllPrompts();
    const totalCount = allPrompts.length;
    const practicedIds = new Set(state.history.map((h) => h.promptId));
    const practicedTotal = allPrompts.filter((p) => practicedIds.has(p.id)).length;
    const allCats = getAllCategories();

    const catItems = allCats
      .map((cat) => {
        const count = allPrompts.filter((p) => p.categoryId === cat.id).length;
        const isActive = state.activeCategoryId === cat.id;
        return `
          <button type="button" class="learncourse-sidebar-item sp-sidebar-item${isActive ? " is-active" : ""}" data-select-cat="${APP.escapeHtml(cat.id)}">
            <span class="sp-sidebar-item-left">
              <span class="sp-cat-dot" style="background-color: ${APP.escapeHtml(cat.color)};"></span>
              <span class="sp-sidebar-name">${APP.escapeHtml(cat.name)}</span>
            </span>
            <span class="sp-sidebar-count">${count}</span>
          </button>
        `;
      })
      .join("");

    speakingSidebarList.innerHTML = `
      <button type="button" class="learncourse-sidebar-item sp-sidebar-item${state.activeCategoryId === "all" ? " is-active" : ""}" data-select-cat="all">
        <span class="sp-sidebar-item-left">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
            <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
            <line x1="12" y1="19" x2="12" y2="23"></line>
          </svg>
          <span class="sp-sidebar-name">Tất cả câu hỏi</span>
        </span>
        <span class="sp-sidebar-count">${totalCount}</span>
      </button>

      <div class="sp-sidebar-section-label">Categories (${allCats.length})</div>
      ${catItems}

      <div class="sp-sidebar-section-label">Tiến độ luyện nói</div>
      <div style="padding: 6px 14px 4px; font-size: 12px; color: var(--color-text-secondary);">
        <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
          <span>Đã luyện</span>
          <strong>${practicedTotal}/${totalCount} câu</strong>
        </div>
        <div class="progress-track" style="height: 7px;">
          <div class="progress-bar" style="width: ${totalCount > 0 ? Math.round((practicedTotal / totalCount) * 100) : 0}%;"></div>
        </div>
      </div>
    `;
  }

  function renderBreadcrumb() {
    const activeCat =
      state.activeCategoryId === "all" ? null : getCategoryById(state.activeCategoryId);
    let trail = `
      <a href="index.html" class="breadcrumb-link">${APP.escapeHtml(APP.DATA.course.title)}</a>
      <span class="breadcrumb-sep" aria-hidden="true">${APP.ICONS.caretRight}</span>
    `;
    if (activeCat) {
      trail += `
        <a href="speaking.html" class="breadcrumb-link" id="spBreadcrumbAll">Luyện phản xạ Speaking</a>
        <span class="breadcrumb-sep" aria-hidden="true">${APP.ICONS.caretRight}</span>
        <span class="breadcrumb-current">${APP.escapeHtml(activeCat.name)}</span>
      `;
    } else {
      trail += `<span class="breadcrumb-current">Luyện phản xạ Speaking</span>`;
    }
    breadcrumbNav.innerHTML = trail;
    const allLink = document.getElementById("spBreadcrumbAll");
    if (allLink) {
      allLink.addEventListener("click", (e) => {
        e.preventDefault();
        selectCategory("all");
      });
    }
  }

  function renderStudioCardHtml() {
    const prompt = getActivePrompt();
    if (!prompt) return "";
    const cat = getCategoryById(prompt.categoryId);
    const filtered = getFilteredPrompts();
    const posIdx = filtered.findIndex((p) => p.id === prompt.id);
    const practicedCount = state.history.filter((h) => h.promptId === prompt.id).length;
    const usedKwSet = new Set(
      state.lastResult && state.lastResult.promptId === prompt.id
        ? state.lastResult.usedKeywords
        : []
    );

    let stageInnerHtml = "";
    let stageClass = "sp-stage-box";

    if (state.phase === "idle" || state.phase === "review") {
      stageInnerHtml = `
        <div class="sp-stage-status">
          <span>Chuẩn bị <strong>${state.settings.prepSec}s</strong> &bull; Trả lời <strong>${state.settings.speakSec}s</strong> &bull; Nhận diện <strong>${state.settings.lang === "en-GB" ? "UK" : "US"}</strong></span>
        </div>
        ${
          state.errorMessage
            ? `<div style="color: var(--color-danger); font-size: 13px; margin-bottom: 12px; font-weight: 500;">${APP.escapeHtml(state.errorMessage)}</div>`
            : ""
        }
        <div class="sp-cta-row">
          <button type="button" class="btn btn-record-start" id="spStartBtn">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>
            <span>${state.phase === "review" ? "Luyện nói lại câu này" : "Bắt đầu phản xạ"}</span>
          </button>
          <button type="button" class="btn btn-outline" id="spRandomBtn">Câu ngẫu nhiên</button>
        </div>
      `;
    } else if (state.phase === "prep") {
      stageClass += " is-prep";
      const pct = state.totalPhaseSec > 0 ? Math.round((state.remainingSec / state.totalPhaseSec) * 100) : 0;
      stageInnerHtml = `
        <div class="sp-timer-display" id="spTimerValue">${state.remainingSec}s</div>
        <div class="sp-stage-status">Thời gian chuẩn bị ý tưởng — sắp bật Micro…</div>
        <div class="sp-progress-bar-wrap"><div class="sp-progress-bar-fill" id="spTimerBar" style="width:${pct}%;"></div></div>
        <div class="sp-cta-row">
          <button type="button" class="btn btn-record-start" id="spSkipPrepBtn">Nói ngay bây giờ</button>
          <button type="button" class="btn btn-outline" id="spCancelBtn">Hủy</button>
        </div>
      `;
    } else if (state.phase === "recording") {
      stageClass += " is-recording";
      const pct = state.totalPhaseSec > 0 ? Math.round((state.remainingSec / state.totalPhaseSec) * 100) : 0;
      const liveWords = countWords(state.finalTranscript + " " + state.interimTranscript);
      stageInnerHtml = `
        <div class="sp-timer-display" id="spTimerValue">${formatTimeSec(state.remainingSec)}</div>
        <div class="sp-stage-status">
          <span class="pronun-rec-dot" aria-hidden="true"></span>
          <span>Đang ghi âm câu trả lời • <strong id="spLiveWordCount">${liveWords}</strong> từ</span>
        </div>
        <div class="sp-wave-bars" id="spWaveBars" aria-hidden="true">
          ${Array.from({ length: 14 }, () => `<span class="sp-wave-bar"></span>`).join("")}
        </div>
        <div class="sp-progress-bar-wrap"><div class="sp-progress-bar-fill" id="spTimerBar" style="width:${pct}%;"></div></div>
        <div class="sp-live-transcript" id="spLiveTranscript">
          ${
            state.finalTranscript || state.interimTranscript
              ? `${APP.escapeHtml(state.finalTranscript)} <span class="sp-live-interim">${APP.escapeHtml(state.interimTranscript)}</span>`
              : `<span class="sp-live-interim">${
                  SpeechRecognitionCtor
                    ? "Đang lắng nghe giọng nói tiếng Anh của bạn…"
                    : "Đang ghi âm giọng nói của bạn (trình duyệt không hỗ trợ gỡ chữ trực tiếp)…"
                }</span>`
          }
        </div>
        <div class="sp-cta-row">
          <button type="button" class="btn btn-success" id="spFinishBtn">Hoàn tất &amp; Xem kết quả</button>
          <button type="button" class="btn btn-outline" id="spCancelBtn">Hủy bỏ</button>
        </div>
      `;
    }

    return `
      <section class="sp-studio-card" id="spStudioCard">
        <div class="sp-prompt-top">
          <div class="sp-prompt-badges">
            <span class="sp-badge-pill">
              <span class="sp-cat-dot" style="background-color:${APP.escapeHtml(cat.color)};"></span>
              <span>${APP.escapeHtml(cat.name)}</span>
            </span>
            ${prompt.tag ? `<span class="sp-badge-pill sp-badge-tag">${APP.escapeHtml(prompt.tag)}</span>` : ""}
            <span class="sp-badge-pill sp-badge-level">${APP.escapeHtml(prompt.level || "B1-B2")}</span>
            ${
              practicedCount > 0
                ? `<span class="sp-badge-pill sp-badge-done">&#10003; Đã luyện ${practicedCount} lần</span>`
                : ""
            }
          </div>
          <div class="sp-prompt-nav">
            <span style="font-size:12px; color:var(--color-text-muted); margin-right:4px;">Câu ${posIdx >= 0 ? posIdx + 1 : 1}/${filtered.length}</span>
            <button type="button" class="sp-nav-mini" id="spPrevPromptBtn" title="Câu trước">&larr;</button>
            <button type="button" class="sp-nav-mini" id="spNextPromptBtn" title="Câu tiếp theo">&rarr;</button>
          </div>
        </div>

        <h2 class="sp-question-text">${APP.escapeHtml(prompt.question)}</h2>

        <div class="sp-question-actions">
          <button type="button" class="audio-btn" data-speak="${APP.escapeHtml(prompt.question)}" data-lang="${state.settings.lang}">
            ${APP.ICONS.speaker}<span>Nghe câu hỏi</span>
          </button>
          ${
            prompt.viHint
              ? `<button type="button" class="sp-nav-mini" id="spToggleHintBtn">${state.showViHint ? "Ẩn dịch tiếng Việt" : "Xem dịch gợi ý"}</button>`
              : ""
          }
          ${
            prompt.sampleAnswer
              ? `<button type="button" class="sp-nav-mini" id="spToggleSampleBtn">${state.showSample ? "Ẩn câu mẫu" : "Xem câu trả lời mẫu"}</button>`
              : ""
          }
        </div>

        ${
          state.showViHint && prompt.viHint
            ? `<div class="sp-vi-hint-box"><strong>Gợi ý:</strong> ${APP.escapeHtml(prompt.viHint)}</div>`
            : ""
        }

        ${
          prompt.keywords && prompt.keywords.length > 0
            ? `
          <div class="sp-keywords-wrap">
            <span class="sp-keywords-label">Cụm từ nên dùng:</span>
            ${prompt.keywords
              .map(
                (kw) =>
                  `<span class="sp-kw-chip${usedKwSet.has(kw) ? " is-used" : ""}">${usedKwSet.has(kw) ? "&#10003; " : ""}${APP.escapeHtml(kw)}</span>`
              )
              .join("")}
          </div>
        `
            : ""
        }

        <div class="${stageClass}">${stageInnerHtml}</div>

        ${
          state.showSample && prompt.sampleAnswer
            ? `
          <div class="sp-sample-box">
            <div class="sp-sample-top">
              <strong style="font-size:13px; color:var(--color-primary);">Câu trả lời mẫu tham khảo</strong>
              <button type="button" class="audio-btn" data-speak="${APP.escapeHtml(prompt.sampleAnswer)}" data-lang="${state.settings.lang}">
                ${APP.ICONS.speaker}<span>Nghe câu mẫu</span>
              </button>
            </div>
            <p class="sp-sample-text">${APP.escapeHtml(prompt.sampleAnswer)}</p>
          </div>
        `
            : ""
        }
      </section>
    `;
  }

  function renderResultCardHtml() {
    const r = state.lastResult;
    if (!r || state.phase !== "review") return "";
    const prompt = getActivePrompt();
    const keywords = prompt ? prompt.keywords : [];

    return `
      <section class="contentblock sp-result-card" id="spResultCard">
        <div class="sp-result-header">
          <h3 class="learncourse-heading" style="margin:0;">Kết quả phản xạ vừa ghi</h3>
          <span class="activity-status-pill">${formatDateTime(r.createdAt)}</span>
        </div>

        ${
          r.audioUrl
            ? `
          <div class="sp-audio-player-box">
            <span style="font-size:12.5px; font-weight:600; color:var(--color-text-secondary);">Nghe lại giọng của bạn:</span>
            <audio controls src="${r.audioUrl}"></audio>
            <a href="${r.audioUrl}" download="speaking-${APP.escapeHtml(r.promptId || "clip")}.webm" class="btn btn-outline" style="height:36px; padding:0 12px; font-size:12.5px;">Tải file âm thanh</a>
          </div>
        `
            : ""
        }

        <div class="sp-metrics-grid">
          <div class="sp-metric-box">
            <div class="sp-metric-label">Số từ đã nói</div>
            <div class="sp-metric-value">${r.wordCount}</div>
            <div class="sp-metric-sub">Trong ${r.durationSec} giây</div>
          </div>
          <div class="sp-metric-box">
            <div class="sp-metric-label">Tốc độ nói</div>
            <div class="sp-metric-value">${r.wpm} <span style="font-size:13px; font-weight:500;">từ/phút</span></div>
            <div class="sp-metric-sub">${APP.escapeHtml(r.paceLabel)}</div>
          </div>
          <div class="sp-metric-box">
            <div class="sp-metric-label">Độ rõ nhận diện</div>
            <div class="sp-metric-value">${r.clarityPct}%</div>
            <div class="sp-metric-sub">Từ đệm (um/uh): ${r.fillerCount}</div>
          </div>
          <div class="sp-metric-box">
            <div class="sp-metric-label">Cụm từ gợi ý đã dùng</div>
            <div class="sp-metric-value">${r.usedKeywords.length}/${keywords.length}</div>
            <div class="sp-metric-sub">${r.usedKeywords.length > 0 ? "Áp dụng tốt!" : "Thử chèn thêm lần sau"}</div>
          </div>
        </div>

        <div class="sp-transcript-panel">
          <div class="sp-transcript-title">Bản gỡ chữ (Transcript) những gì bạn vừa nói</div>
          <div class="sp-transcript-body">
            ${
              r.transcript
                ? highlightTranscriptKeywords(r.transcript, keywords)
                : `<span style="color:var(--color-text-muted); font-style:italic;">${
                    r.hasSpeechApi
                      ? "(Không nhận diện được chữ — bạn vẫn có thể nghe lại bản ghi âm bên trên)"
                      : "(Trình duyệt hiện tại không hỗ trợ Web Speech API gỡ chữ tự động — dùng Chrome/Edge để bật transcript)"
                  }</span>`
            }
          </div>
        </div>

        <div style="font-size: 13.5px; color: var(--color-text-secondary); padding: 10px 14px; border-radius: var(--radius-md); background: var(--color-bg-subtle);">
          <strong>Gợi ý cải thiện:</strong> ${APP.escapeHtml(r.coachingTip)}
        </div>
      </section>
    `;
  }

  function renderMain() {
    const s = state.settings;
    const allCats = getAllCategories();
    const allPrompts = getAllPrompts();
    const filteredPrompts = getFilteredPrompts();
    const allCount = allPrompts.length;
    const activePrompt = getActivePrompt();
    const activeCat =
      state.activeCategoryId === "all" ? null : getCategoryById(state.activeCategoryId);
    const subTags = getAvailableSubTags(state.activeCategoryId);

    const headingTitle = activeCat ? `Speaking — ${activeCat.name}` : "Luyện phản xạ Speaking 30s";
    const headingSub = activeCat
      ? activeCat.description || `Luyện phản xạ trả lời nhanh chủ đề ${activeCat.name}.`
      : "Nghe câu hỏi tiếng Anh, đếm ngược chuẩn bị nhanh, ghi âm trả lời và nghe lại giọng của chính mình.";

    const chipsHtml = [
      `<button type="button" class="sp-cat-chip${state.activeCategoryId === "all" ? " is-active" : ""}" data-sp-cat="all">Tất cả (${allCount})</button>`,
      ...allCats.map((c) => {
        const cnt = allPrompts.filter((p) => p.categoryId === c.id).length;
        return `
          <button type="button" class="sp-cat-chip${state.activeCategoryId === c.id ? " is-active" : ""}" data-sp-cat="${APP.escapeHtml(c.id)}">
            <span class="sp-cat-dot" style="background-color:${APP.escapeHtml(c.color)};"></span>
            <span>${APP.escapeHtml(c.name)} (${cnt})</span>
          </button>
        `;
      })
    ].join("");

    const subTagsHtml =
      subTags.length > 0
        ? `
          <div class="sp-subtag-bar" role="group" aria-label="Lọc theo mảng kỹ thuật">
            <span style="font-size:12px; font-weight:600; color:var(--color-text-muted); margin-right:2px;">Mảng:</span>
            <button type="button" class="sp-subtag-pill${state.activeSubTag === "all" ? " is-active" : ""}" data-sp-tag="all">Tất cả (${getCategoryPrompts(state.activeCategoryId).length})</button>
            ${subTags
              .map((tag) => {
                const cnt = getCategoryPrompts(state.activeCategoryId).filter((p) => p.tag === tag).length;
                return `<button type="button" class="sp-subtag-pill${state.activeSubTag === tag ? " is-active" : ""}" data-sp-tag="${APP.escapeHtml(tag)}">${APP.escapeHtml(tag)} (${cnt})</button>`;
              })
              .join("")}
          </div>
        `
        : "";

    let bottomBodyHtml = "";
    if (state.bottomTab === "prompts") {
      bottomBodyHtml = `
        <div class="sp-list-header-row">
          <span style="font-size:12.5px; color:var(--color-text-secondary);">
            Hiển thị <strong>${filteredPrompts.length}</strong> câu hỏi${state.promptSearch.trim() ? ` khớp "${APP.escapeHtml(state.promptSearch.trim())}"` : ""}
          </span>
          <input type="text" class="termlist-filter-input" id="spPromptSearchInput" placeholder="Tìm async, middleware, EC2, S3..." value="${APP.escapeHtml(state.promptSearch)}" />
        </div>
        ${
          filteredPrompts.length > 0
            ? `
          <div class="sp-prompt-list">
            ${filteredPrompts
              .map((p, idx) => {
                const isAct = activePrompt && p.id === activePrompt.id;
                const times = state.history.filter((h) => h.promptId === p.id).length;
                const isCustom = String(p.id).startsWith("sp-custom-");
                return `
                  <div class="sp-prompt-row${isAct ? " is-active" : ""}" data-select-prompt="${APP.escapeHtml(p.id)}" role="button" tabindex="0">
                    <div style="min-width:0; flex:1;">
                      <div style="font-size:14px; font-weight:600; color:var(--color-text); line-height:1.4;">${idx + 1}. ${APP.escapeHtml(p.question)}</div>
                      ${p.viHint ? `<div style="font-size:12px; color:var(--color-text-muted); margin-top:2px;">${APP.escapeHtml(p.viHint)}</div>` : ""}
                    </div>
                    <div class="sp-prompt-row-right" style="display:flex; align-items:center; gap:6px; flex-shrink:0; flex-wrap:wrap; justify-content:flex-end;">
                      ${p.tag ? `<span class="sp-badge-pill sp-badge-tag">${APP.escapeHtml(p.tag)}</span>` : ""}
                      <span class="sp-badge-pill sp-badge-level">${APP.escapeHtml(p.level || "B1-B2")}</span>
                      ${times > 0 ? `<span class="activity-status-pill">${times}x</span>` : ""}
                      ${IS_ADMIN && isCustom ? `<button type="button" class="sp-nav-mini" data-del-custom-prompt="${APP.escapeHtml(p.id)}" style="color:var(--color-danger);" title="Xóa câu hỏi tự tạo">Xóa</button>` : ""}
                    </div>
                  </div>
                `;
              })
              .join("")}
          </div>
        `
            : `<div class="empty-state" style="padding:26px 0;"><p>Không tìm thấy câu hỏi nào khớp với bộ lọc hiện tại.</p></div>`
        }
      `;
    } else {
      bottomBodyHtml =
        state.history.length > 0
          ? `
            ${IS_ADMIN ? `<div style="display:flex; justify-content:flex-end; margin-bottom:10px;"><button type="button" class="clear-search-btn" id="clearHistoryBtn" style="color:var(--color-danger);">Xóa lịch sử luyện tập</button></div>` : ""}
            ${state.history
              .map((h) => {
                const audioUrl = state.sessionAudioUrls.get(h.id) || "";
                return `
                  <div class="sp-history-item">
                    <div class="sp-history-meta">
                      <span>${formatDateTime(h.createdAt)}</span>
                      <span><strong>${h.wordCount} từ</strong> &bull; ${h.durationSec}s &bull; ${h.wpm} WPM &bull; Độ rõ ${h.clarityPct}%</span>
                    </div>
                    <div class="sp-history-q">${APP.escapeHtml(h.question)}</div>
                    <div class="sp-history-t">${h.transcript ? `"${APP.escapeHtml(h.transcript)}"` : "(Không có transcript)"}</div>
                    ${audioUrl ? `<audio controls src="${audioUrl}" style="width:100%; height:34px;"></audio>` : ""}
                  </div>
                `;
              })
              .join("")}
          `
          : `<div class="empty-state" style="padding:26px 0;"><p>Bạn chưa ghi âm câu Speaking nào. Hãy bấm <strong>Bắt đầu phản xạ</strong> ở phía trên nhé!</p></div>`;
    }

    mainContentMount.innerHTML = `
      <div class="sp-hero-header">
        <div>
          <h1 class="learncourse-heading-xl">${APP.escapeHtml(headingTitle)}</h1>
          <p class="sp-hero-subtitle">${APP.escapeHtml(headingSub)}</p>
        </div>
        ${
          IS_ADMIN
            ? `<div class="sp-hero-actions">
                <button type="button" class="btn btn-outline" id="openSpCatsBtn">Quản lý Category</button>
                <button type="button" class="btn btn-primary" id="openCustomPromptBtn">+ Thêm câu hỏi</button>
              </div>`
            : ""
        }
      </div>

      ${spStore ? spStore.renderBarHtml(APP.escapeHtml) : ""}

      <div class="sp-cat-chips">${chipsHtml}</div>
      ${subTagsHtml}

      <div class="sp-settings-bar" role="group" aria-label="Cài đặt thời gian và giọng đọc">
        <div class="audio-setting-group">
          <span class="audio-setting-label">Chuẩn bị:</span>
          <div class="audio-pill-group">
            ${[0, 5, 10, 15]
              .map(
                (sec) =>
                  `<button type="button" class="pager-pill${s.prepSec === sec ? " is-active" : ""}" data-sp-set="prepSec" data-sp-val="${sec}">${sec === 0 ? "0s" : sec + "s"}</button>`
              )
              .join("")}
          </div>
        </div>
        <div class="audio-setting-group">
          <span class="audio-setting-label">Trả lời:</span>
          <div class="audio-pill-group">
            ${[30, 45, 60]
              .map(
                (sec) =>
                  `<button type="button" class="pager-pill${s.speakSec === sec ? " is-active" : ""}" data-sp-set="speakSec" data-sp-val="${sec}">${sec}s</button>`
              )
              .join("")}
          </div>
        </div>
        <div class="audio-setting-group">
          <span class="audio-setting-label">Giọng:</span>
          <div class="audio-pill-group">
            <button type="button" class="pager-pill${s.lang === "en-US" ? " is-active" : ""}" data-sp-set="lang" data-sp-val="en-US">US</button>
            <button type="button" class="pager-pill${s.lang === "en-GB" ? " is-active" : ""}" data-sp-set="lang" data-sp-val="en-GB">UK</button>
          </div>
        </div>
      </div>

      ${renderStudioCardHtml()}
      ${renderResultCardHtml()}

      <section class="contentblock">
        <div class="sp-bottom-tabs">
          <button type="button" class="sp-tab-btn${state.bottomTab === "prompts" ? " is-active" : ""}" data-sp-tab="prompts">Danh sách câu hỏi (${filteredPrompts.length})</button>
          <button type="button" class="sp-tab-btn${state.bottomTab === "history" ? " is-active" : ""}" data-sp-tab="history">Lịch sử đã luyện (${state.history.length})</button>
        </div>
        ${bottomBodyHtml}
      </section>
    `;

    const searchInput = document.getElementById("spPromptSearchInput");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        state.promptSearch = e.target.value;
        const pos = e.target.selectionStart;
        renderMain();
        const refreshed = document.getElementById("spPromptSearchInput");
        if (refreshed) {
          refreshed.focus();
          if (typeof pos === "number") refreshed.setSelectionRange(pos, pos);
        }
      });
    }
  }

  function renderStudioCardOnly() {
    const existing = document.getElementById("spStudioCard");
    if (!existing) {
      renderMain();
      return;
    }
    const tmp = document.createElement("div");
    tmp.innerHTML = renderStudioCardHtml().trim();
    existing.replaceWith(tmp.firstElementChild);
  }

  function updateTimerDomOnly() {
    const valEl = document.getElementById("spTimerValue");
    const barEl = document.getElementById("spTimerBar");
    if (valEl) {
      valEl.textContent =
        state.phase === "prep" ? `${state.remainingSec}s` : formatTimeSec(state.remainingSec);
    }
    if (barEl && state.totalPhaseSec > 0) {
      barEl.style.width = `${Math.round((state.remainingSec / state.totalPhaseSec) * 100)}%`;
    }
  }

  function updateLiveTranscriptDomOnly() {
    const box = document.getElementById("spLiveTranscript");
    const cnt = document.getElementById("spLiveWordCount");
    const total = countWords(state.finalTranscript + " " + state.interimTranscript);
    if (cnt) cnt.textContent = String(total);
    if (box) {
      box.innerHTML = `${APP.escapeHtml(state.finalTranscript)} <span class="sp-live-interim">${APP.escapeHtml(state.interimTranscript)}</span>`;
    }
  }

  function renderAll() {
    renderSidebar();
    renderBreadcrumb();
    renderMain();
  }

  /* ========================================================================
     Event Handling
     ======================================================================== */
  function selectPromptByDelta(delta) {
    if (state.phase === "prep" || state.phase === "recording") cancelSession();
    const list = getFilteredPrompts();
    if (!list.length) return;
    const curIdx = Math.max(0, list.findIndex((p) => p.id === state.activePromptId));
    const nextIdx = (curIdx + delta + list.length) % list.length;
    state.activePromptId = list[nextIdx].id;
    state.phase = "idle";
    state.lastResult = null;
    state.showViHint = false;
    state.showSample = false;
    renderMain();
  }

  function selectRandomPrompt() {
    if (state.phase === "prep" || state.phase === "recording") cancelSession();
    const list = getFilteredPrompts();
    if (list.length <= 1) return;
    const others = list.filter((p) => p.id !== state.activePromptId);
    const chosen = others[Math.floor(Math.random() * others.length)];
    state.activePromptId = chosen.id;
    state.phase = "idle";
    state.lastResult = null;
    state.showViHint = false;
    state.showSample = false;
    renderMain();
    APP.showToast("Đã chọn câu hỏi ngẫu nhiên!");
  }

  function selectCategory(catId) {
    if (state.phase === "prep" || state.phase === "recording") cancelSession();
    state.activeCategoryId = catId;
    state.activeSubTag = "all";
    state.promptSearch = "";
    const list = getFilteredPrompts();
    if (list.length > 0 && !list.some((p) => p.id === state.activePromptId)) {
      state.activePromptId = list[0].id;
    }
    state.phase = "idle";
    state.lastResult = null;
    state.showViHint = false;
    state.showSample = false;
    syncUrlCat();
    renderAll();
  }

  if (speakingSidebarList) {
    speakingSidebarList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-select-cat]");
      if (!btn) return;
      selectCategory(btn.dataset.selectCat);
      const wrapper = document.getElementById("learnCourseWrapper");
      if (wrapper) wrapper.classList.remove("is-mobile-open");
    });
  }

  mainContentMount.addEventListener("click", async (e) => {
    const jdbBtn = e.target.closest("[data-jdb-action]");
    if (jdbBtn && spStore) {
      const act = jdbBtn.dataset.jdbAction;
      const spImportInput = document.getElementById("spImportJsonInput");
      if (act === "connect") {
        const res = await spStore.connectFile();
        if (res.ok) {
          state.customCategories = spStore.data.customCategories;
          state.customPrompts = spStore.data.customPrompts;
          state.history = spStore.data.history;
          APP.showToast(`Đã kết nối trực tiếp với ${res.fileName}!`);
        }
        renderAll();
      } else if (act === "export") {
        spStore.exportFile();
        APP.showToast("Đã tải file speaking-custom.json!");
      } else if (act === "import" && spImportInput) {
        spImportInput.click();
      } else if (act === "reload") {
        try {
          await spStore.reloadOriginal();
          state.customCategories = spStore.data.customCategories;
          state.customPrompts = spStore.data.customPrompts;
          state.history = spStore.data.history;
          APP.showToast("Đã đồng bộ lại từ data/speaking-custom.json gốc!");
          renderAll();
        } catch (_) {
          APP.showToast("Không tải lại được file gốc.");
        }
      }
      return;
    }

    const catBtn = e.target.closest("[data-sp-cat]");
    if (catBtn) {
      selectCategory(catBtn.dataset.spCat);
      return;
    }

    const tagBtn = e.target.closest("[data-sp-tag]");
    if (tagBtn) {
      if (state.phase === "prep" || state.phase === "recording") cancelSession();
      state.activeSubTag = tagBtn.dataset.spTag;
      const list = getFilteredPrompts();
      if (list.length > 0 && !list.some((p) => p.id === state.activePromptId)) {
        state.activePromptId = list[0].id;
      }
      state.phase = "idle";
      state.lastResult = null;
      renderMain();
      return;
    }

    const delCustomBtn = e.target.closest("[data-del-custom-prompt]");
    if (delCustomBtn) {
      if (!IS_ADMIN) return;
      e.stopPropagation();
      const pid = delCustomBtn.dataset.delCustomPrompt;
      state.customPrompts = state.customPrompts.filter((p) => p.id !== pid);
      await persistSpeakingJson();
      if (state.activePromptId === pid) {
        const list = getFilteredPrompts();
        state.activePromptId = list[0] ? list[0].id : "";
      }
      APP.showToast("Đã xóa câu hỏi tự tạo khỏi JSON.");
      renderAll();
      return;
    }

    if (e.target.closest("#openSpCatsBtn")) {
      openCategoryModal();
      return;
    }

    const setBtn = e.target.closest("[data-sp-set]");
    if (setBtn) {
      if (state.phase === "prep" || state.phase === "recording") return;
      const k = setBtn.dataset.spSet;
      const v = setBtn.dataset.spVal;
      state.settings[k] = k === "lang" ? v : Number(v);
      saveJson(SETTINGS_KEY, state.settings);
      renderMain();
      return;
    }

    if (e.target.closest("#spStartBtn")) {
      startPrepFlow();
      return;
    }
    if (e.target.closest("#spSkipPrepBtn")) {
      beginRecording();
      return;
    }
    if (e.target.closest("#spFinishBtn")) {
      finishRecording();
      return;
    }
    if (e.target.closest("#spCancelBtn")) {
      cancelSession();
      return;
    }
    if (e.target.closest("#spRandomBtn")) {
      selectRandomPrompt();
      return;
    }
    if (e.target.closest("#spPrevPromptBtn")) {
      selectPromptByDelta(-1);
      return;
    }
    if (e.target.closest("#spNextPromptBtn")) {
      selectPromptByDelta(1);
      return;
    }
    if (e.target.closest("#spToggleHintBtn")) {
      state.showViHint = !state.showViHint;
      renderStudioCardOnly();
      return;
    }
    if (e.target.closest("#spToggleSampleBtn")) {
      state.showSample = !state.showSample;
      renderStudioCardOnly();
      return;
    }
    if (e.target.closest("#openCustomPromptBtn")) {
      openCustomModal();
      return;
    }

    const tabBtn = e.target.closest("[data-sp-tab]");
    if (tabBtn) {
      state.bottomTab = tabBtn.dataset.spTab;
      renderMain();
      return;
    }

    const promptRow = e.target.closest("[data-select-prompt]");
    if (promptRow) {
      if (state.phase === "prep" || state.phase === "recording") cancelSession();
      state.activePromptId = promptRow.dataset.selectPrompt;
      state.phase = "idle";
      state.lastResult = null;
      state.showViHint = false;
      state.showSample = false;
      renderMain();
      const scrollArea = document.getElementById("mainScrollArea");
      if (scrollArea) scrollArea.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (e.target.closest("#clearHistoryBtn")) {
      state.history = [];
      state.sessionAudioUrls.clear();
      await persistSpeakingJson();
      APP.showToast("Đã xóa lịch sử luyện Speaking.");
      renderMain();
    }
  });

  /* Custom Prompt Modal */
  function openCustomModal() {
    if (!IS_ADMIN) return;
    const cats = getAllCategories();
    const defaultCat =
      state.activeCategoryId !== "all" ? state.activeCategoryId : cats[0] ? cats[0].id : "software";
    cpCategorySelect.innerHTML = cats
      .map(
        (c) =>
          `<option value="${APP.escapeHtml(c.id)}"${c.id === defaultCat ? " selected" : ""}>${APP.escapeHtml(c.name)}</option>`
      )
      .join("");
    cpQuestionInput.value = "";
    cpHintInput.value = "";
    cpKeywordsInput.value = "";
    cpSampleInput.value = "";
    customPromptModal.hidden = false;
    cpQuestionInput.focus();
  }

  function closeCustomModal() {
    customPromptModal.hidden = true;
  }

  customPromptCloseBtn.addEventListener("click", closeCustomModal);
  customPromptCancelBtn.addEventListener("click", closeCustomModal);
  customPromptModal.addEventListener("click", (e) => {
    if (e.target === customPromptModal) closeCustomModal();
  });

  customPromptForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!IS_ADMIN) return;
    const question = cpQuestionInput.value.trim();
    if (!question) return;
    const keywords = cpKeywordsInput.value
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
    const chosenCat = cpCategorySelect.value || SP_DATA.categories[0].id;
    const newPrompt = {
      id: `sp-custom-${Date.now().toString(36)}`,
      categoryId: chosenCat,
      tag: chosenCat === "software" ? "Custom Tech" : "",
      level: cpLevelSelect.value || "B1-B2",
      question,
      viHint: cpHintInput.value.trim(),
      keywords,
      sampleAnswer: cpSampleInput.value.trim()
    };
    state.customPrompts.unshift(newPrompt);
    persistSpeakingJson().then(() => renderAll());
    state.activeCategoryId = chosenCat;
    state.activeSubTag = "all";
    state.activePromptId = newPrompt.id;
    state.phase = "idle";
    state.lastResult = null;
    syncUrlCat();
    closeCustomModal();
    APP.showToast("Đã thêm câu hỏi Speaking mới vào JSON!");
    renderAll();
  });

  /* Manage Categories Modal (Add/Delete Custom Categories) */
  function renderCatSwatches() {
    if (!spCatSwatches) return;
    spCatSwatches.innerHTML = CAT_COLORS.map(
      (hex) =>
        `<button type="button" class="sp-swatch-btn${state.selectedCatColor === hex ? " is-selected" : ""}" style="background-color:${hex};" data-sp-swatch="${hex}" aria-label="Chọn màu ${hex}"></button>`
    ).join("");
  }

  function renderCatManageList() {
    if (!spCatManageList) return;
    const builtInIds = new Set(SP_DATA.categories.map((c) => c.id));
    const allPrompts = getAllPrompts();
    spCatManageList.innerHTML = getAllCategories()
      .map((cat) => {
        const cnt = allPrompts.filter((p) => p.categoryId === cat.id).length;
        const isBuiltIn = builtInIds.has(cat.id);
        return `
          <div class="sp-cat-manage-row">
            <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
              <span class="sp-cat-dot" style="background-color:${APP.escapeHtml(cat.color)};"></span>
              <div style="min-width:0; flex:1;">
                <div style="font-size:14px; font-weight:600; color:var(--color-text);">${APP.escapeHtml(cat.name)} <span style="font-size:12px; font-weight:500; color:var(--color-text-muted);">(${cnt} câu)</span></div>
                ${cat.description ? `<div style="font-size:12px; color:var(--color-text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${APP.escapeHtml(cat.description)}</div>` : ""}
              </div>
            </div>
            <div>
              ${
                isBuiltIn
                  ? `<span style="font-size:11.5px; color:var(--color-text-muted); padding:2px 8px; border-radius:999px; background:var(--color-bg-subtle);">Mặc định</span>`
                  : `<button type="button" class="sp-nav-mini" data-del-sp-cat="${APP.escapeHtml(cat.id)}" style="color:var(--color-danger);">Xóa</button>`
              }
            </div>
          </div>
        `;
      })
      .join("");
  }

  function openCategoryModal() {
    if (!IS_ADMIN || !spCategoryModal) return;
    spCatNameInput.value = "";
    spCatDescInput.value = "";
    state.selectedCatColor = CAT_COLORS[getAllCategories().length % CAT_COLORS.length];
    renderCatSwatches();
    renderCatManageList();
    spCategoryModal.hidden = false;
    spCatNameInput.focus();
  }

  function closeCategoryModal() {
    if (spCategoryModal) spCategoryModal.hidden = true;
  }

  if (spSidebarManageCatsBtn) spSidebarManageCatsBtn.addEventListener("click", openCategoryModal);
  if (spCatModalCloseBtn) spCatModalCloseBtn.addEventListener("click", closeCategoryModal);
  if (spCatModalDoneBtn) spCatModalDoneBtn.addEventListener("click", closeCategoryModal);
  if (spCategoryModal) {
    spCategoryModal.addEventListener("click", (e) => {
      if (e.target === spCategoryModal) closeCategoryModal();
    });
  }
  if (spCatSwatches) {
    spCatSwatches.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-sp-swatch]");
      if (!btn) return;
      state.selectedCatColor = btn.dataset.spSwatch;
      renderCatSwatches();
    });
  }
  if (spCategoryForm) {
    spCategoryForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!IS_ADMIN) return;
      const name = spCatNameInput.value.trim();
      if (!name) return;
      if (getAllCategories().some((c) => c.name.toLowerCase() === name.toLowerCase())) {
        APP.showToast("Tên Category này đã tồn tại!");
        return;
      }
      let id = slugifyCat(name);
      if (getAllCategories().some((c) => c.id === id)) id += "-" + Date.now().toString(36).slice(-4);
      state.customCategories.push({
        id,
        name,
        description: spCatDescInput.value.trim(),
        color: state.selectedCatColor
      });
      persistSpeakingJson().then(() => renderAll());
      spCatNameInput.value = "";
      spCatDescInput.value = "";
      renderCatManageList();
      renderAll();
      APP.showToast(`Đã thêm Category "${name}" vào JSON!`);
    });
  }
  if (spCatManageList) {
    spCatManageList.addEventListener("click", (e) => {
      const delBtn = e.target.closest("[data-del-sp-cat]");
      if (!delBtn) return;
      const cid = delBtn.dataset.delSpCat;
      state.customCategories = state.customCategories.filter((c) => c.id !== cid);
      state.customPrompts.forEach((p) => {
        if (p.categoryId === cid) p.categoryId = "software";
      });
      persistSpeakingJson().then(() => renderAll());
      if (state.activeCategoryId === cid) state.activeCategoryId = "all";
      renderCatManageList();
      renderAll();
      APP.showToast("Đã xóa Category tự tạo khỏi JSON.");
    });
  }

  const spImportInput = document.getElementById("spImportJsonInput");
  if (spImportInput && spStore) {
    spImportInput.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      spImportInput.value = "";
      if (!file) return;
      try {
        await spStore.importFile(file);
        state.customCategories = spStore.data.customCategories;
        state.customPrompts = spStore.data.customPrompts;
        state.history = spStore.data.history;
        APP.showToast("Đã nhập dữ liệu Speaking từ file JSON!");
        renderAll();
      } catch (_) {
        APP.showToast("File JSON không hợp lệ.");
      }
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!customPromptModal.hidden) closeCustomModal();
    else if (spCategoryModal && !spCategoryModal.hidden) closeCategoryModal();
  });

  window.addEventListener("pagehide", stopAllTimersAndAudio);
  window.addEventListener("beforeunload", stopAllTimersAndAudio);

  (async function bootstrap() {
    if (spStore) {
      await spStore.load();
      if (spStore.data.customCategories.length > 0 || spStore.data.customPrompts.length > 0 || spStore.data.history.length > 0) {
        state.customCategories = spStore.data.customCategories;
        state.customPrompts = spStore.data.customPrompts;
        state.history = spStore.data.history;
      }
    }
    if (state.activeCategoryId !== "all" && !getAllCategories().some((c) => c.id === state.activeCategoryId)) {
      state.activeCategoryId = "all";
    }
    const initList = getFilteredPrompts();
    if (initList.length > 0 && !initList.some((p) => p.id === state.activePromptId)) {
      state.activePromptId = initList[0].id;
    }
    renderAll();
  })();
})();
