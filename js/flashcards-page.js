/* flashcards.html — Dedicated Flashcards Term List page (?list=1..23) */
(function () {
  "use strict";

  const APP = window.BT_TOEIC_APP;
  const list = APP.getListByNumber(APP.getQueryParam("list", "1"));

  let termFilterQuery = "";
  let isShuffled = false;
  let shuffledOrder = [];
  let pageFilter = "all";

  /* Repeat loop playback & audio settings state */
  const RATE_STORAGE_KEY = "bt_toeic_speech_rate_v1";
  const DELAY_STORAGE_KEY = "bt_toeic_loop_delay_v1";
  const PRONUN_LANG_STORAGE_KEY = "bt_toeic_pronun_lang_v1";
  const SHOW_IMAGES_STORAGE_KEY = "bt_toeic_show_images_v1";
  const LOOP_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>`;
  const PAUSE_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect></svg>`;
  const MIC_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>`;
  const STOP_REC_ICON = `<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2.5"></rect></svg>`;
  const TEMP_ADD_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`;
  const TEMP_ADDED_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
  const TEMP_LIST_ICON = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6"></path><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"></path></svg>`;

  function loadPronunLang() {
    try {
      const l = localStorage.getItem(PRONUN_LANG_STORAGE_KEY);
      if (l === "en-US" || l === "en-GB") return l;
    } catch (_) {
      /* ignore */
    }
    return "en-US";
  }

  function loadShowImages() {
    try {
      const v = localStorage.getItem(SHOW_IMAGES_STORAGE_KEY);
      if (v === "0") return false;
      if (v === "1") return true;
    } catch (_) {
      /* ignore */
    }
    return true;
  }

  function loadSpeechRate() {
    try {
      const r = parseFloat(localStorage.getItem(RATE_STORAGE_KEY));
      if (r === 0.72 || r === 0.95) return r;
    } catch (_) {
      /* ignore */
    }
    return 0.95;
  }

  function loadLoopDelay() {
    try {
      const d = parseInt(localStorage.getItem(DELAY_STORAGE_KEY), 10);
      if (d === 1 || d === 2 || d === 3) return d;
    } catch (_) {
      /* ignore */
    }
    return 2;
  }

  let speechRate = loadSpeechRate();
  let loopDelaySec = loadLoopDelay();
  let pronunLang = loadPronunLang();
  let showImages = loadShowImages();
  let loopingKey = null;
  let loopSessionId = 0;
  let loopTimerId = null;
  let activeLoopUtterance = null;

  /* Pronunciation check (Web Speech API) state */
  const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  let recordingKey = null;
  let recordingTargetText = "";
  let activeRecognition = null;
  let recordingTimeoutId = null;
  const pronunStateMap = new Map(); // key -> { status, targetText, interim, result, error }

  const SPELLING_EQUIV = {
    colour: "color",
    colours: "colors",
    favour: "favor",
    favours: "favors",
    favourite: "favorite",
    centre: "center",
    centres: "centers",
    theatre: "theater",
    organise: "organize",
    organised: "organized",
    organisation: "organization",
    recognise: "recognize",
    programme: "program",
    catalogue: "catalog",
    cancelled: "canceled",
    cancelling: "canceling",
    travelling: "traveling",
    travelled: "traveled",
    traveller: "traveler",
    cheque: "check",
    behaviour: "behavior",
    labour: "labor",
    neighbour: "neighbor",
    licence: "license",
    defence: "defense",
    offence: "offense",
    practise: "practice",
    analyse: "analyze",
    apologise: "apologize",
    realise: "realize",
    specialise: "specialize",
    summarise: "summarize",
    minimise: "minimize",
    maximise: "maximize",
    enquire: "inquire",
    enquiry: "inquiry",
    fulfil: "fulfill",
    grey: "gray",
    tyre: "tire",
    storey: "story"
  };

  function normalizePronunText(raw) {
    return cleanSpokenText(raw)
      .toLowerCase()
      .replace(/[’'`]/g, "'")
      .replace(/[-–—/]/g, " ")
      .replace(/[^a-z0-9'\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .split(" ")
      .filter(Boolean)
      .map((tok) => {
        const cleanTok = tok.replace(/^'+|'+$/g, "");
        return SPELLING_EQUIV[cleanTok] || cleanTok;
      })
      .filter(Boolean)
      .join(" ");
  }

  function phoneticSkeleton(word) {
    let s = String(word || "").toLowerCase().replace(/[^a-z]/g, "");
    if (!s) return "";
    s = s
      .replace(/^kn/, "n")
      .replace(/^wr/, "r")
      .replace(/^ps/, "s")
      .replace(/^wh/, "w")
      .replace(/tion|sion|cian/g, "shn")
      .replace(/ough/g, "o")
      .replace(/igh/g, "i")
      .replace(/ph/g, "f")
      .replace(/ck/g, "k")
      .replace(/qu/g, "kw")
      .replace(/c(?=[eiy])/g, "s")
      .replace(/c/g, "k")
      .replace(/g(?=[eiy])/g, "j")
      .replace(/x/g, "ks")
      .replace(/z/g, "s")
      .replace(/([a-z])\1+/g, "$1");
    const first = s[0];
    const rest = s.slice(1).replace(/[aeiouy]/g, "");
    return first + rest;
  }

  function levenshteinDistance(a, b) {
    if (a === b) return 0;
    const m = a.length;
    const n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
    const prev = new Array(n + 1);
    const curr = new Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      curr[0] = i;
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      }
      for (let j = 0; j <= n; j++) prev[j] = curr[j];
    }
    return prev[n];
  }

  function charSimilarity(a, b) {
    if (!a && !b) return 1;
    if (!a || !b) return 0;
    const maxLen = Math.max(a.length, b.length);
    return Math.max(0, 1 - levenshteinDistance(a, b) / maxLen);
  }

  function scoreWordPair(expectedWord, spokenWord) {
    if (!expectedWord || !spokenWord) return 0;
    if (expectedWord === spokenWord) return 1;
    const charSim = charSimilarity(expectedWord, spokenWord);
    const phonSim = charSimilarity(phoneticSkeleton(expectedWord), phoneticSkeleton(spokenWord));
    return Math.min(1, charSim * 0.65 + phonSim * 0.35);
  }

  function evaluatePronunciation(expectedRaw, alternatives) {
    const expectedClean = cleanSpokenText(expectedRaw);
    const expectedNorm = normalizePronunText(expectedClean);
    const expectedTokens = expectedNorm.split(" ").filter(Boolean);
    const alts = Array.isArray(alternatives) ? alternatives : [];

    let best = {
      score: 0,
      transcript: alts[0] ? String(alts[0].transcript || "").trim() : "",
      confidence: alts[0] ? Number(alts[0].confidence) || 0 : 0,
      wordTokens: null
    };

    for (let idx = 0; idx < alts.length; idx++) {
      const rawTranscript = String(alts[idx].transcript || "").trim();
      const conf = Number(alts[idx].confidence) || 0;
      const spokenNorm = normalizePronunText(rawTranscript);
      if (!spokenNorm) continue;

      let score = 0;
      let wordTokens = null;

      if (expectedTokens.length <= 3) {
        if (spokenNorm === expectedNorm) {
          if (idx === 0) {
            score = conf > 0 ? Math.round(82 + Math.min(1, conf) * 18) : 96;
          } else {
            score = Math.max(82, 93 - idx * 3);
          }
        } else {
          const spokenTokens = spokenNorm.split(" ").filter(Boolean);
          // Check if the exact target phrase appears inside spoken text (e.g. "the accountant")
          if (spokenNorm.includes(expectedNorm)) {
            const extraRatio = expectedNorm.length / spokenNorm.length;
            score = Math.round(78 + extraRatio * 14);
          } else if (expectedTokens.length === 1 && spokenTokens.length > 1) {
            let bestTokSim = 0;
            for (const tok of spokenTokens) {
              bestTokSim = Math.max(bestTokSim, scoreWordPair(expectedTokens[0], tok));
            }
            score = Math.round(bestTokSim * 82);
          } else {
            const fullCharSim = charSimilarity(expectedNorm, spokenNorm);
            const fullPhonSim = charSimilarity(
              expectedTokens.map(phoneticSkeleton).join(" "),
              spokenTokens.map(phoneticSkeleton).join(" ")
            );
            score = Math.round((fullCharSim * 0.65 + fullPhonSim * 0.35) * 92);
          }
        }
      } else {
        // Multi-word sentence evaluation with per-word alignment
        const spokenTokens = spokenNorm.split(" ").filter(Boolean);
        const usedSpoken = new Set();
        let matchedSum = 0;
        const displayWords = expectedClean.split(/\s+/).filter(Boolean);

        wordTokens = displayWords.map((origWord) => {
          const normW = normalizePronunText(origWord);
          if (!normW) return { text: origWord, matched: true };
          let bestIdx = -1;
          let bestSim = 0;
          for (let j = 0; j < spokenTokens.length; j++) {
            if (usedSpoken.has(j)) continue;
            const sim = scoreWordPair(normW, spokenTokens[j]);
            if (sim > bestSim) {
              bestSim = sim;
              bestIdx = j;
            }
          }
          const isMatch = bestSim >= 0.72;
          if (bestIdx >= 0 && isMatch) {
            usedSpoken.add(bestIdx);
            matchedSum += bestSim;
          } else {
            matchedSum += bestSim * 0.45;
          }
          return { text: origWord, matched: isMatch };
        });

        const tokenScore = expectedTokens.length > 0 ? matchedSum / expectedTokens.length : 0;
        const lengthPenalty =
          spokenTokens.length > expectedTokens.length * 1.45
            ? Math.max(0.75, expectedTokens.length / spokenTokens.length)
            : 1;
        score = Math.round(Math.min(100, tokenScore * lengthPenalty * 100));
        if (spokenNorm === expectedNorm) {
          score = conf > 0 ? Math.round(86 + Math.min(1, conf) * 14) : 98;
        }
      }

      score = Math.max(0, Math.min(100, score));
      if (score > best.score || (score === best.score && idx === 0)) {
        best = {
          score,
          transcript: rawTranscript,
          confidence: conf,
          wordTokens
        };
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

    return {
      score: best.score,
      level,
      verdict,
      transcript: best.transcript,
      expected: expectedClean,
      wordTokens: best.wordTokens,
      confidence: best.confidence
    };
  }

  function renderPronunPanelHtml(key) {
    const entry = pronunStateMap.get(key);
    if (!entry) return "";

    if (entry.status === "listening") {
      const targetPreview =
        entry.targetText.length > 68 ? entry.targetText.slice(0, 68) + "…" : entry.targetText;
      return `
        <div class="pronun-panel is-listening">
          <div class="pronun-top-row" style="margin-bottom: 4px;">
            <div class="pronun-status-left">
              <span class="pronun-rec-dot" aria-hidden="true"></span>
              <strong>Đang ghi âm (${pronunLang === "en-GB" ? "UK" : "US"})…</strong>
              <span>Hãy đọc: <em>"${APP.escapeHtml(targetPreview)}"</em></span>
            </div>
            <div class="pronun-actions">
              <button type="button" class="pronun-mini-btn" data-pronun-stop="${APP.escapeHtml(key)}">Dừng</button>
            </div>
          </div>
          ${
            entry.interim
              ? `<div class="pronun-detail-line">Đang nghe thấy: <strong>"${APP.escapeHtml(entry.interim)}"</strong></div>`
              : `<div class="pronun-detail-line">Nói to, rõ vào micro. Hệ thống sẽ tự chấm ngay khi bạn đọc xong.</div>`
          }
        </div>
      `;
    }

    if (entry.status === "error") {
      return `
        <div class="pronun-panel is-error">
          <div class="pronun-top-row" style="margin-bottom: 4px;">
            <div class="pronun-status-left">
              <span class="pronun-verdict-badge">Không thể ghi âm</span>
            </div>
            <div class="pronun-actions">
              <button type="button" class="pronun-mini-btn" data-pronun-retry="${APP.escapeHtml(key)}" data-pronun-text="${APP.escapeHtml(entry.targetText)}">Thử lại</button>
              <button type="button" class="pronun-mini-btn" data-pronun-close="${APP.escapeHtml(key)}" aria-label="Đóng">&times;</button>
            </div>
          </div>
          <div class="pronun-detail-line">${APP.escapeHtml(entry.error)}</div>
        </div>
      `;
    }

    if (entry.status === "result" && entry.result) {
      const r = entry.result;
      const sentenceBreakdown =
        r.wordTokens && r.wordTokens.length > 0
          ? `<div class="pronun-detail-line" style="margin-top:4px;">Đối chiếu từng từ: ${r.wordTokens
              .map(
                (t) =>
                  `<span class="${t.matched ? "pronun-word-match" : "pronun-word-miss"}">${APP.escapeHtml(t.text)}</span>`
              )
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
              <button type="button" class="pronun-mini-btn" data-pronun-close="${APP.escapeHtml(key)}" aria-label="Đóng">&times;</button>
            </div>
          </div>
          <div class="pronun-meter-wrap" role="progressbar" aria-valuenow="${r.score}" aria-valuemin="0" aria-valuemax="100" aria-label="Mức độ chính xác phát âm">
            <div class="pronun-meter-track">
              <div class="pronun-meter-fill" style="width: ${r.score}%;"></div>
            </div>
          </div>
          <div class="pronun-detail-line">
            Bạn vừa đọc: <strong>"${APP.escapeHtml(r.transcript || "(không rõ)")}"</strong>
          </div>
          ${sentenceBreakdown}
        </div>
      `;
    }

    return "";
  }

  function syncPronunButtons() {
    mainContentMount.querySelectorAll(".audio-mic-btn").forEach((btn) => {
      const key = btn.dataset.pronunKey;
      const isThis = recordingKey !== null && key === recordingKey;
      const isInline = btn.classList.contains("audio-mic-btn-inline");
      btn.classList.toggle("is-recording", isThis);
      btn.setAttribute("aria-pressed", String(isThis));
      btn.title = isThis ? "Nhấn để dừng ghi âm" : isInline ? "Kiểm tra phát âm câu ví dụ" : "Ghi âm kiểm tra phát âm";
      btn.innerHTML = isInline
        ? isThis
          ? STOP_REC_ICON
          : MIC_ICON
        : `${isThis ? STOP_REC_ICON : MIC_ICON}<span>${isThis ? "Đang nghe..." : "Đọc"}</span>`;
    });
  }

  function updatePronunSlot(key) {
    const slots = mainContentMount.querySelectorAll(".pronun-panel-slot");
    for (const slot of slots) {
      if (slot.dataset.pronunPanel === key) {
        slot.innerHTML = renderPronunPanelHtml(key);
        break;
      }
    }
    syncPronunButtons();
  }

  function stopPronunCheck(keepExistingResult) {
    if (recordingTimeoutId !== null) {
      clearTimeout(recordingTimeoutId);
      recordingTimeoutId = null;
    }
    const prevKey = recordingKey;
    recordingKey = null;
    recordingTargetText = "";
    const rec = activeRecognition;
    activeRecognition = null;
    if (rec) {
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.stop();
      } catch (_) {
        /* ignore */
      }
    }
    if (prevKey && !keepExistingResult) {
      const cur = pronunStateMap.get(prevKey);
      if (cur && cur.status === "listening") {
        pronunStateMap.delete(prevKey);
      }
      updatePronunSlot(prevKey);
    } else {
      syncPronunButtons();
    }
  }

  function startPronunCheck(key, rawText) {
    const targetText = cleanSpokenText(rawText);
    if (!targetText) return;

    stopLoop(true);
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }

    if (!SpeechRecognitionCtor) {
      pronunStateMap.set(key, {
        status: "error",
        targetText,
        error:
          "Trình duyệt này chưa hỗ trợ Web Speech API. Vui lòng mở bằng Google Chrome hoặc Microsoft Edge để kiểm tra phát âm."
      });
      updatePronunSlot(key);
      return;
    }

    stopPronunCheck(false);

    recordingKey = key;
    recordingTargetText = targetText;
    pronunStateMap.set(key, {
      status: "listening",
      targetText,
      interim: ""
    });
    updatePronunSlot(key);

    let finalized = false;
    const recognition = new SpeechRecognitionCtor();
    activeRecognition = recognition;
    recognition.lang = pronunLang;
    recognition.interimResults = true;
    recognition.maxAlternatives = 5;
    recognition.continuous = false;

    const maxMs = targetText.split(/\s+/).length > 4 ? 14000 : 7500;
    recordingTimeoutId = setTimeout(() => {
      if (activeRecognition === recognition && !finalized) {
        try {
          recognition.stop();
        } catch (_) {}
      }
    }, maxMs);

    recognition.onresult = (event) => {
      if (activeRecognition !== recognition) return;
      const lastIdx = event.results.length - 1;
      const resList = event.results[lastIdx];
      if (!resList) return;

      if (!resList.isFinal) {
        const interimText = resList[0] ? String(resList[0].transcript || "").trim() : "";
        const cur = pronunStateMap.get(key);
        if (cur && cur.status === "listening") {
          cur.interim = interimText;
          updatePronunSlot(key);
        }
        return;
      }

      finalized = true;
      const alternatives = [];
      for (let i = 0; i < resList.length; i++) {
        alternatives.push({
          transcript: resList[i].transcript,
          confidence: resList[i].confidence
        });
      }
      const evaluation = evaluatePronunciation(targetText, alternatives);
      pronunStateMap.set(key, {
        status: "result",
        targetText,
        result: evaluation
      });
      stopPronunCheck(true);
      updatePronunSlot(key);
    };

    recognition.onerror = (event) => {
      if (activeRecognition !== recognition) return;
      finalized = true;
      const code = event && event.error ? event.error : "unknown";
      let message = "Không thể nhận diện giọng nói. Hãy thử đọc lại gần micro hơn nhé!";
      if (code === "not-allowed" || code === "service-not-allowed") {
        message =
          "Chưa được cấp quyền Micro. Hãy bấm biểu tượng khóa/micro trên thanh địa chỉ trình duyệt để cho phép Micro (cần chạy qua localhost hoặc https://).";
      } else if (code === "no-speech") {
        message = "Chưa nghe thấy giọng nói — bạn hãy nhấn Đọc lại và nói to, rõ hơn nhé!";
      } else if (code === "audio-capture") {
        message = "Không tìm thấy thiết bị Micro trên máy của bạn.";
      } else if (code === "network") {
        message = "Cần kết nối Internet để trình duyệt nhận diện phát âm tiếng Anh.";
      }
      pronunStateMap.set(key, {
        status: "error",
        targetText,
        error: message
      });
      stopPronunCheck(true);
      updatePronunSlot(key);
    };

    recognition.onend = () => {
      if (activeRecognition !== recognition) return;
      if (!finalized) {
        const cur = pronunStateMap.get(key);
        if (cur && cur.status === "listening" && cur.interim) {
          const evaluation = evaluatePronunciation(targetText, [
            { transcript: cur.interim, confidence: 0 }
          ]);
          pronunStateMap.set(key, {
            status: "result",
            targetText,
            result: evaluation
          });
        } else {
          pronunStateMap.set(key, {
            status: "error",
            targetText,
            error: "Chưa nghe thấy giọng nói — hãy bấm thử lại và đọc rõ từ vựng nhé!"
          });
        }
        stopPronunCheck(true);
        updatePronunSlot(key);
      }
    };

    try {
      recognition.start();
    } catch (err) {
      pronunStateMap.set(key, {
        status: "error",
        targetText,
        error: "Không khởi động được Micro. Vui lòng thử lại sau giây lát."
      });
      stopPronunCheck(true);
      updatePronunSlot(key);
    }
  }

  function cleanSpokenText(rawText) {
    return String(rawText || "")
      .replace(/\(=Dịch:[\s\S]*?\)/gi, "")
      .replace(/[\[\]]/g, "")
      .trim();
  }

  function syncLoopButtons() {
    mainContentMount.querySelectorAll(".audio-loop-btn").forEach((btn) => {
      const isThis = loopingKey !== null && btn.dataset.loopKey === loopingKey;
      btn.classList.toggle("is-looping", isThis);
      btn.setAttribute("aria-pressed", String(isThis));
      btn.title = isThis ? "Tạm dừng nghe lặp lại" : `Nghe lặp lại (nghỉ ${loopDelaySec}s)`;
      btn.innerHTML = `${isThis ? PAUSE_ICON : LOOP_ICON}<span>${isThis ? "Tạm dừng" : "Lặp"}</span>`;
    });
  }

  function stopLoop(cancelSpeech) {
    loopSessionId++;
    if (loopTimerId !== null) {
      clearTimeout(loopTimerId);
      loopTimerId = null;
    }
    activeLoopUtterance = null;
    loopingKey = null;
    if (cancelSpeech && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {
        /* ignore */
      }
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

    stopLoop(true);
    loopingKey = key;
    const mySession = loopSessionId;
    syncLoopButtons();

    function speakOnce() {
      if (mySession !== loopSessionId) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(spoken);
        utter.lang = "en-US";
        utter.rate = speechRate;
        const voices = window.speechSynthesis.getVoices();
        const preferred =
          voices.find((v) => v.lang.toLowerCase() === "en-us") ||
          voices.find((v) => v.lang.toLowerCase().startsWith("en"));
        if (preferred) utter.voice = preferred;

        let scheduled = false;
        const scheduleNext = () => {
          if (scheduled || mySession !== loopSessionId) return;
          scheduled = true;
          loopTimerId = setTimeout(speakOnce, loopDelaySec * 1000);
        };
        utter.onend = scheduleNext;
        utter.onerror = scheduleNext;

        activeLoopUtterance = utter;
        window.speechSynthesis.speak(utter);
      } catch (_) {
        stopLoop(false);
      }
    }

    speakOnce();
  }

  const sidebarListTitle = document.getElementById("sidebarListTitle");
  const lessonSidebarList = document.getElementById("lessonSidebarList");
  const breadcrumbNav = document.getElementById("breadcrumbNav");
  const prevLessonLink = document.getElementById("prevLessonLink");
  const nextLessonLink = document.getElementById("nextLessonLink");
  const mainContentMount = document.getElementById("mainContentMount");
  const mainScrollArea = document.getElementById("mainScrollArea");
  const completeAndNextBtn = document.getElementById("completeAndNextBtn");

  /* Handle clicks on loop buttons, audio settings pills, and stop loop if user clicks any normal speaker button */
  mainContentMount.addEventListener("click", (e) => {
    const rateBtn = e.target.closest("[data-rate]");
    if (rateBtn) {
      const nextRate = parseFloat(rateBtn.dataset.rate);
      if (nextRate === 0.72 || nextRate === 0.95) {
        speechRate = nextRate;
        try {
          localStorage.setItem(RATE_STORAGE_KEY, String(speechRate));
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
      const nextDelay = parseInt(delayBtn.dataset.delay, 10);
      if (nextDelay === 1 || nextDelay === 2 || nextDelay === 3) {
        loopDelaySec = nextDelay;
        try {
          localStorage.setItem(DELAY_STORAGE_KEY, String(loopDelaySec));
        } catch (_) {}
        mainContentMount.querySelectorAll("[data-delay]").forEach((b) => {
          b.classList.toggle("is-active", parseInt(b.dataset.delay, 10) === loopDelaySec);
        });
        syncLoopButtons();
        APP.showToast(`Nghỉ giữa các lần lặp: ${loopDelaySec}s`);
      }
      return;
    }

    const showImgBtn = e.target.closest("[data-show-images]");
    if (showImgBtn) {
      const nextShow = showImgBtn.dataset.showImages === "1";
      if (nextShow !== showImages) {
        showImages = nextShow;
        try {
          localStorage.setItem(SHOW_IMAGES_STORAGE_KEY, showImages ? "1" : "0");
        } catch (_) {}
        const prevScroll = mainScrollArea ? mainScrollArea.scrollTop : 0;
        renderMain();
        if (mainScrollArea) mainScrollArea.scrollTop = prevScroll;
        APP.showToast(showImages ? "Đã bật hiển thị hình ảnh từ vựng" : "Đã ẩn toàn bộ hình ảnh từ vựng");
      }
      return;
    }

    const pronunLangBtn = e.target.closest("[data-pronun-lang]");
    if (pronunLangBtn) {
      const nextLang = pronunLangBtn.dataset.pronunLang;
      if (nextLang === "en-US" || nextLang === "en-GB") {
        pronunLang = nextLang;
        try {
          localStorage.setItem(PRONUN_LANG_STORAGE_KEY, pronunLang);
        } catch (_) {}
        mainContentMount.querySelectorAll("[data-pronun-lang]").forEach((b) => {
          b.classList.toggle("is-active", b.dataset.pronunLang === pronunLang);
        });
        APP.showToast(pronunLang === "en-GB" ? "Giọng chấm phát âm: Anh - Anh (UK)" : "Giọng chấm phát âm: Anh - Mỹ (US)");
      }
      return;
    }

    const micBtn = e.target.closest(".audio-mic-btn");
    if (micBtn) {
      e.stopPropagation();
      const key = micBtn.dataset.pronunKey;
      const text = micBtn.dataset.pronunText;
      if (recordingKey === key) {
        stopPronunCheck(false);
      } else {
        startPronunCheck(key, text);
      }
      return;
    }

    const pronunStopBtn = e.target.closest("[data-pronun-stop]");
    if (pronunStopBtn) {
      e.stopPropagation();
      stopPronunCheck(false);
      return;
    }

    const pronunRetryBtn = e.target.closest("[data-pronun-retry]");
    if (pronunRetryBtn) {
      e.stopPropagation();
      startPronunCheck(pronunRetryBtn.dataset.pronunRetry, pronunRetryBtn.dataset.pronunText);
      return;
    }

    const pronunCloseBtn = e.target.closest("[data-pronun-close]");
    if (pronunCloseBtn) {
      e.stopPropagation();
      const key = pronunCloseBtn.dataset.pronunClose;
      if (recordingKey === key) stopPronunCheck(false);
      pronunStateMap.delete(key);
      updatePronunSlot(key);
      return;
    }

    const loopBtn = e.target.closest(".audio-loop-btn");
    if (loopBtn) {
      e.stopPropagation();
      stopPronunCheck(false);
      const key = loopBtn.dataset.loopKey;
      const text = loopBtn.dataset.loopText;
      if (loopingKey === key) {
        stopLoop(true);
      } else {
        startLoop(key, text);
      }
      return;
    }

    const tempBtn = e.target.closest(".audio-temp-btn");
    if (tempBtn) {
      e.stopPropagation();
      const targetWord = tempBtn.dataset.tempWord;
      const term = list.words.find((w) => w.word === targetWord);
      if (!term) return;
      const tempId = APP.makeTempQueueId("toeic", list.number, term.word);
      const res = APP.toggleTempPodcastItem({
        id: tempId,
        source: "toeic",
        sourceLabel: list.title,
        listNumber: list.number,
        word: term.word,
        pos: term.pos,
        phonetic: term.phonetic,
        meaning: term.meaning,
        examples: term.examples,
        image: term.image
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
      if (loopingKey !== null) stopLoop(false);
    }
  });

  window.addEventListener("pagehide", () => {
    stopLoop(true);
    stopPronunCheck(false);
  });
  window.addEventListener("beforeunload", () => {
    stopLoop(true);
    stopPronunCheck(false);
  });

  const modal = APP.createModalController(() => renderSidebar());
  APP.initSharedShell({
    onProgressReset: () => renderSidebar()
  });

  document.title = `${list.title} - Từ vựng: Flashcards - Complete TOEIC - BT TOEIC`;

  function renderSidebar() {
    const completedSet = APP.loadCompletedSet();
    sidebarListTitle.textContent = list.title;
    sidebarListTitle.href = `flashcards.html?list=${list.number}`;

    const activityItemsHtml = list.activities
      .map((act) => {
        const isDone = completedSet.has(act.id);
        const isActive = act.key === "flashcards";
        const iconHtml = isDone ? APP.ICONS.check : APP.ICONS[act.icon];
        const pageHrefMap = {
          flashcards: `flashcards.html?list=${list.number}`,
          quiz: `quiz.html?list=${list.number}`,
          matching: `matching.html?list=${list.number}`,
          listening: `listening.html?list=${list.number}`,
          translation: `translation.html?list=${list.number}`,
          dictation: `dictation.html?list=${list.number}`
        };
        if (pageHrefMap[act.key]) {
          return `
            <a href="${pageHrefMap[act.key]}" class="sidebar-activity-item${isActive ? " is-active" : ""}">
              <span class="learncourse-activity-icon${isDone ? " completed" : ""}" aria-hidden="true">${iconHtml}</span>
              <span><strong>${APP.escapeHtml(act.prefix)}</strong> ${APP.escapeHtml(act.label)}</span>
            </a>
          `;
        }
        return `
          <button type="button" class="sidebar-activity-item" data-activity-id="${act.id}">
            <span class="learncourse-activity-icon${isDone ? " completed" : ""}" aria-hidden="true">${iconHtml}</span>
            <span><strong>${APP.escapeHtml(act.prefix)}</strong> ${APP.escapeHtml(act.label)}</span>
          </button>
        `;
      })
      .join("");

    const nextList = list.number < APP.VOCAB_LISTS.length ? APP.getListByNumber(list.number + 1) : null;
    const nextHtml = nextList
      ? `
        <div class="sidebar-next-lesson">
          <div class="sidebar-next-label">Bài học tiếp theo:</div>
          <a href="flashcards.html?list=${nextList.number}" class="sidebar-next-link">${APP.escapeHtml(nextList.title)} (${nextList.wordCount} từ)</a>
        </div>
      `
      : "";

    lessonSidebarList.innerHTML = `
      ${activityItemsHtml}
      <a href="index.html" class="sidebar-back-unit-btn">&larr; Quay lại chương học</a>
      ${nextHtml}
    `;

    lessonSidebarList.querySelectorAll("button[data-activity-id]").forEach((btn) => {
      btn.addEventListener("click", () => modal.open(btn.dataset.activityId));
    });
  }

  function renderHeaderNav() {
    breadcrumbNav.innerHTML = `
      <a href="index.html" class="breadcrumb-link">${APP.escapeHtml(APP.DATA.course.title)}</a>
      <span class="breadcrumb-sep" aria-hidden="true">${APP.ICONS.caretRight}</span>
      <a href="index.html" class="breadcrumb-link">Từ vựng TOEIC</a>
      <span class="breadcrumb-sep" aria-hidden="true">${APP.ICONS.caretRight}</span>
      <span class="breadcrumb-current">${APP.escapeHtml(list.title)}</span>
    `;

    if (list.number > 1) {
      prevLessonLink.href = `flashcards.html?list=${list.number - 1}`;
      prevLessonLink.style.opacity = "1";
      prevLessonLink.style.pointerEvents = "auto";
    } else {
      prevLessonLink.removeAttribute("href");
      prevLessonLink.style.opacity = "0.4";
      prevLessonLink.style.pointerEvents = "none";
    }

    if (list.number < APP.VOCAB_LISTS.length) {
      nextLessonLink.href = `flashcards.html?list=${list.number + 1}`;
      nextLessonLink.style.opacity = "1";
      nextLessonLink.style.pointerEvents = "auto";
    } else {
      nextLessonLink.removeAttribute("href");
      nextLessonLink.style.opacity = "0.4";
      nextLessonLink.style.pointerEvents = "none";
    }
  }

  function getActiveWords() {
    let words =
      isShuffled && shuffledOrder.length === list.words.length
        ? shuffledOrder.map((idx) => list.words[idx])
        : list.words;

    const q = termFilterQuery.trim().toLowerCase();
    if (q) {
      words = words.filter(
        (w) =>
          w.word.toLowerCase().includes(q) ||
          w.meaning.toLowerCase().includes(q) ||
          w.phonetic.toLowerCase().includes(q)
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
    const badge = document.getElementById("toeicTempCountBadge");
    if (badge) badge.textContent = String(queue.length);
    const link = document.getElementById("toeicTempPodcastLink");
    if (link) link.classList.toggle("has-items", queue.length > 0);
  }

  window.addEventListener("focus", syncTempQueueUi);

  function renderTermCard(term, tempIdSet) {
    const mediaHtml =
      showImages && term.image
        ? `
        <div class="termlist-item-media">
          <img src="${APP.escapeHtml(term.image)}" alt="${APP.escapeHtml(term.word)}" loading="lazy" onerror="this.parentElement.style.display='none'" />
        </div>
      `
        : "";

    const examplesHtml =
      term.examples && term.examples.length > 0
        ? `
          <div class="termlist-section-label">Ví dụ:</div>
          <ul class="termlist-examples">
            ${term.examples
              .map((ex, exIdx) => {
                const exKey = `ex:${term.word}:${exIdx}`;
                const isLoopingEx = loopingKey === exKey;
                const isRecordingEx = recordingKey === exKey;
                return `
                <li>
                  <button type="button" class="audio-btn audio-btn-inline" data-speak="${APP.escapeHtml(ex)}" data-lang="en-US" title="Nghe câu ví dụ" aria-label="Nghe câu ví dụ">
                    ${APP.ICONS.speaker}
                  </button>
                  <button
                    type="button"
                    class="audio-btn audio-loop-btn audio-loop-btn-inline${isLoopingEx ? " is-looping" : ""}"
                    data-loop-key="${APP.escapeHtml(exKey)}"
                    data-loop-text="${APP.escapeHtml(ex)}"
                    title="${isLoopingEx ? "Tạm dừng nghe lặp lại" : `Nghe lặp lại câu ví dụ (nghỉ ${loopDelaySec}s)`}"
                    aria-pressed="${isLoopingEx ? "true" : "false"}"
                  >
                    ${isLoopingEx ? PAUSE_ICON : LOOP_ICON}<span>${isLoopingEx ? "Tạm dừng" : "Lặp"}</span>
                  </button>
                  <button
                    type="button"
                    class="audio-btn audio-mic-btn audio-mic-btn-inline${isRecordingEx ? " is-recording" : ""}"
                    data-pronun-key="${APP.escapeHtml(exKey)}"
                    data-pronun-text="${APP.escapeHtml(ex)}"
                    title="${isRecordingEx ? "Nhấn để dừng ghi âm" : "Kiểm tra phát âm câu ví dụ"}"
                    aria-label="Kiểm tra phát âm câu ví dụ"
                    aria-pressed="${isRecordingEx ? "true" : "false"}"
                  >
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

    const wordKey = `w:${term.word}`;
    const isLoopingWord = loopingKey === wordKey;
    const isRecordingWord = recordingKey === wordKey;
    const tempId = APP.makeTempQueueId("toeic", list.number, term.word);
    const isInTemp = tempIdSet ? tempIdSet.has(tempId) : APP.isInTempPodcastQueue(tempId);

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
              <button
                type="button"
                class="audio-btn audio-loop-btn${isLoopingWord ? " is-looping" : ""}"
                data-loop-key="${APP.escapeHtml(wordKey)}"
                data-loop-text="${APP.escapeHtml(term.word)}"
                title="${isLoopingWord ? "Tạm dừng nghe lặp lại" : `Nghe lặp lại (nghỉ ${loopDelaySec}s)`}"
                aria-pressed="${isLoopingWord ? "true" : "false"}"
              >
                ${isLoopingWord ? PAUSE_ICON : LOOP_ICON}<span>${isLoopingWord ? "Tạm dừng" : "Lặp"}</span>
              </button>
              <button
                type="button"
                class="audio-btn audio-mic-btn${isRecordingWord ? " is-recording" : ""}"
                data-pronun-key="${APP.escapeHtml(wordKey)}"
                data-pronun-text="${APP.escapeHtml(term.word)}"
                title="${isRecordingWord ? "Nhấn để dừng ghi âm" : "Ghi âm kiểm tra phát âm"}"
                aria-label="Ghi âm kiểm tra phát âm từ ${APP.escapeHtml(term.word)}"
                aria-pressed="${isRecordingWord ? "true" : "false"}"
              >
                ${isRecordingWord ? STOP_REC_ICON : MIC_ICON}<span>${isRecordingWord ? "Đang nghe..." : "Đọc"}</span>
              </button>
              <button
                type="button"
                class="audio-btn audio-temp-btn${isInTemp ? " is-in-temp" : ""}"
                data-temp-id="${APP.escapeHtml(tempId)}"
                data-temp-word="${APP.escapeHtml(term.word)}"
                title="${isInTemp ? "Bỏ khỏi danh sách nghe tạm" : "Thêm vào danh sách nghe thụ động tạm thời"}"
                aria-pressed="${isInTemp ? "true" : "false"}"
              >
                ${isInTemp ? TEMP_ADDED_ICON : TEMP_ADD_ICON}<span>${isInTemp ? "Đã thêm tạm" : "Nghe tạm"}</span>
              </button>
            </h2>
            <div class="pronun-panel-slot" data-pronun-panel="${APP.escapeHtml(wordKey)}">${renderPronunPanelHtml(wordKey)}</div>
            <div class="termlist-section-label">Định nghĩa:</div>
            <div class="termlist-meaning">${APP.escapeHtml(term.meaning)}</div>
            ${examplesHtml}
          </div>
          ${mediaHtml}
        </div>
      </article>
    `;
  }

  function renderMain() {
    const filteredWords = getActiveWords();
    let visibleWords = filteredWords;
    if (!termFilterQuery.trim() && pageFilter === "1") {
      visibleWords = filteredWords.slice(0, 30);
    } else if (!termFilterQuery.trim() && pageFilter === "2") {
      visibleWords = filteredWords.slice(30);
    }

    const tempQueue = APP.loadTempPodcastQueue();
    const tempIdSet = new Set(tempQueue.map((x) => x.id));

    const cardsHtml =
      visibleWords.length > 0
        ? visibleWords.map((term) => renderTermCard(term, tempIdSet)).join("")
        : `
          <div class="contentblock empty-state">
            <h3>Không tìm thấy từ vựng</h3>
            <p>Không có từ nào trong ${APP.escapeHtml(list.title)} khớp với "${APP.escapeHtml(termFilterQuery.trim())}".</p>
          </div>
        `;

    mainContentMount.innerHTML = `
      <div class="flashcard-play-wrap">
        <a href="review.html?list=${list.number}" class="btn btn-sky">Luyện tập flashcards</a>
        <a href="podcast.html?list=${list.number}" class="btn btn-podcast-launch">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6"></path><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"></path></svg>
          <span>Nghe thụ động (Podcast)</span>
        </a>
        <a href="podcast.html?list=temp" class="btn btn-temp-podcast${tempQueue.length > 0 ? " has-items" : ""}" id="toeicTempPodcastLink" title="Mở danh sách nghe thụ động tạm thời">
          ${TEMP_LIST_ICON}
          <span>Nghe tạm</span>
          <span class="temp-count-badge" id="toeicTempCountBadge">${tempQueue.length}</span>
        </a>
      </div>

      <div class="flashcard-toolbar">
        <button type="button" class="shuffle-link-btn" id="toggleShuffleBtn">
          ${APP.ICONS.shuffle}
          <span>${isShuffled ? "Đang xem ngẫu nhiên (Bấm để về thứ tự gốc)" : "Xem ngẫu nhiên"}</span>
        </button>

        <input
          type="text"
          class="termlist-filter-input"
          id="termFilterInput"
          placeholder="Lọc nhanh trong ${APP.escapeHtml(list.title)}..."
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
        <div class="audio-setting-group">
          <span class="audio-setting-label">Hình ảnh:</span>
          <div class="audio-pill-group">
            <button type="button" class="pager-pill${showImages ? " is-active" : ""}" data-show-images="1">Hiện</button>
            <button type="button" class="pager-pill${!showImages ? " is-active" : ""}" data-show-images="0">Ẩn</button>
          </div>
        </div>
      </div>

      <div class="termlist-meta-row">
        <div class="termlist-count">List có <strong>${list.wordCount}</strong> từ${termFilterQuery.trim() ? ` (đang hiện ${filteredWords.length} từ khớp)` : ""}</div>
        ${
          !termFilterQuery.trim() && list.wordCount > 30
            ? `
          <div class="termlist-pager" role="group" aria-label="Phân trang từ vựng">
            <button type="button" class="pager-pill${pageFilter === "all" ? " is-active" : ""}" data-page="all">Tất cả (${list.wordCount})</button>
            <button type="button" class="pager-pill${pageFilter === "1" ? " is-active" : ""}" data-page="1">Trang 1 (1–30)</button>
            <button type="button" class="pager-pill${pageFilter === "2" ? " is-active" : ""}" data-page="2">Trang 2 (31–${list.wordCount})</button>
          </div>
        `
            : ""
        }
      </div>

      <section aria-label="Danh sách từ vựng ${APP.escapeHtml(list.title)}">
        ${cardsHtml}
      </section>
    `;

    const shuffleBtn = document.getElementById("toggleShuffleBtn");
    const filterInput = document.getElementById("termFilterInput");

    if (shuffleBtn) {
      shuffleBtn.addEventListener("click", () => {
        isShuffled = !isShuffled;
        if (isShuffled) {
          const indices = list.words.map((_, i) => i);
          for (let i = indices.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [indices[i], indices[j]] = [indices[j], indices[i]];
          }
          shuffledOrder = indices;
          APP.showToast("Đã xáo trộn thứ tự từ vựng");
        } else {
          shuffledOrder = [];
        }
        renderMain();
      });
    }

    if (filterInput) {
      filterInput.addEventListener("input", (e) => {
        termFilterQuery = e.target.value;
        renderMain();
        const refreshed = document.getElementById("termFilterInput");
        if (refreshed) {
          refreshed.focus();
          refreshed.setSelectionRange(refreshed.value.length, refreshed.value.length);
        }
      });
    }

    mainContentMount.querySelectorAll(".pager-pill[data-page]").forEach((pill) => {
      pill.addEventListener("click", () => {
        pageFilter = pill.dataset.page;
        renderMain();
        mainScrollArea.scrollTop = 0;
      });
    });
  }

  completeAndNextBtn.addEventListener("click", () => {
    const completedSet = APP.loadCompletedSet();
    completedSet.add(`list-${list.number}:flashcards`);
    APP.saveCompletedSet(completedSet);
    if (list.number < APP.VOCAB_LISTS.length) {
      window.location.href = `flashcards.html?list=${list.number + 1}`;
    } else {
      window.location.href = "index.html";
    }
  });

  renderSidebar();
  renderHeaderNav();
  renderMain();
})();
