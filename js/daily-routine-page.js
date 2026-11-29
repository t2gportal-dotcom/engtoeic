/* daily-routine.html — 20-Minute Daily Remote English Routine & Streak Tracker backed by data/daily-routine.json */
(function () {
  "use strict";

  const APP = window.BT_TOEIC_APP;
  const JSON_DB = window.BT_TOEIC_JSON_DB;
  const IS_ADMIN = Boolean(window.BT_TOEIC_AUTH && window.BT_TOEIC_AUTH.isAdmin && window.BT_TOEIC_AUTH.isAdmin());
  const SW_TOPICS = (window.BT_TOEIC_SW_VOCAB_DATA && window.BT_TOEIC_SW_VOCAB_DATA.topics) || [];
  const SP_PROMPTS = (window.BT_TOEIC_SPEAKING_DATA && window.BT_TOEIC_SPEAKING_DATA.prompts) || [];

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
    return {
      version: 1,
      updatedAt: obj.updatedAt || new Date().toISOString(),
      targetMinutes: [15, 20, 30].includes(Number(obj.targetMinutes)) ? Number(obj.targetMinutes) : 20,
      currentSwTopicIndex: Math.min(Math.max(parseInt(obj.currentSwTopicIndex, 10) || 0, 0), Math.max(0, SW_TOPICS.length - 1)),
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

  /* Focus Timer state */
  let timerTotalSec = 20 * 60;
  let timerRemSec = 20 * 60;
  let timerRunning = false;
  let timerInterval = null;
  let phrasebookPreview = [];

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
        APP.showToast("Tuyệt vời! Bạn đã hoàn thành đủ 20 phút hôm nay & giữ chuỗi Streak!");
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
     Daily Content Pickers
     ======================================================================== */
  function getTodayPicks() {
    const seed = getDaySeed();
    const swTopic = SW_TOPICS[store.data.currentSwTopicIndex] || SW_TOPICS[0];
    const startIdx = swTopic && swTopic.words.length > 0 ? ((seed * 8) % Math.max(1, swTopic.words.length - 8)) : 0;
    const todayWords = swTopic ? swTopic.words.slice(startIdx, startIdx + 8) : [];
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

    return { swTopic, todayWords, todayPara, todaySpeaking, todayPhrases };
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
      <span class="breadcrumb-current">Lộ trình 20 phút / ngày</span>
    `;
  }

  function renderHeatmapHtml(completedDates) {
    const set = new Set(completedDates);
    const todayKey = getTodayKey();
    const cells = [];
    for (let offset = 27; offset >= 0; offset--) {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      const key = formatDateKey(d);
      const isDone = set.has(key);
      const isToday = key === todayKey;
      cells.push(
        `<div class="dr-heat-cell${isDone ? " is-done" : ""}${isToday ? " is-today" : ""}" title="${key}${isDone ? " • Đã hoàn thành" : ""}">${d.getDate()}</div>`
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
          <h1 class="learncourse-heading-xl">Lộ trình 20 phút mỗi ngày (Remote IT)</h1>
          <p class="dr-subtitle">Mỗi ngày chỉ cần hoàn thành 4 chặng ngắn bên dưới để giữ chuỗi Streak và tự tin dùng tiếng Anh trong môi trường công nghệ.</p>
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

          <div class="dr-heatmap-title">Lịch học 28 ngày gần nhất</div>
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
              ${[5, 10, 20, 30]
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
          <!-- Block 1: 5m Software Vocab -->
          <div class="dr-block${checks.has("block-vocab") ? " is-checked" : ""}">
            <button type="button" class="dr-check-btn" data-dr-check="block-vocab" aria-label="Đánh dấu xong Chặng 1">${APP.ICONS.check}</button>
            <div class="dr-block-body">
              <div class="dr-block-top">
                <span class="dr-block-title">Chặng 1: Học 8 từ vựng Software mới</span>
                <span class="dr-block-time">5 phút</span>
              </div>
              <p class="dr-block-desc">Chủ đề ưu tiên hiện tại: <strong>${picks.swTopic ? `#${picks.swTopic.priority} ${APP.escapeHtml(picks.swTopic.title)}` : ""}</strong>. Bấm vào từng từ dưới đây để nghe nhanh:</p>
              ${
                picks.todayWords.length > 0
                  ? `
                <div class="dr-preview-box">
                  <div class="dr-word-chip-row">
                    ${picks.todayWords
                      .map(
                        (w) =>
                          `<button type="button" class="dr-word-chip" data-speak="${APP.escapeHtml(w.word)}" data-lang="en-US" title="${APP.escapeHtml(w.meaning.split("\n")[0])}">${APP.escapeHtml(w.word)}</button>`
                      )
                      .join("")}
                  </div>
                </div>
              `
                  : ""
              }
              <div class="dr-block-actions">
                <a href="software-vocab.html?topic=${picks.swTopic ? encodeURIComponent(picks.swTopic.id) : "standup"}" class="btn btn-primary" style="height:34px; padding:0 14px; font-size:13px;">Mở Từ vựng Software &rarr;</a>
              </div>
            </div>
          </div>

          <!-- Block 2: 5m Survival Phrases -->
          <div class="dr-block${checks.has("block-phrase") ? " is-checked" : ""}">
            <button type="button" class="dr-check-btn" data-dr-check="block-phrase" aria-label="Đánh dấu xong Chặng 2">${APP.ICONS.check}</button>
            <div class="dr-block-body">
              <div class="dr-block-top">
                <span class="dr-block-title">Chặng 2: Đọc thuộc 2 mẫu câu sinh tồn Dev Remote</span>
                <span class="dr-block-time">5 phút</span>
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
                <span class="dr-block-time">5 phút</span>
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
                <span class="dr-block-time">5 phút</span>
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
        store.data.currentSwTopicIndex = parseInt(e.target.value, 10) || 0;
        await store.save();
        renderMain();
      });
    }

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

  window.addEventListener("pagehide", stopTimer);

  (async function start() {
    renderSidebarAndBreadcrumb();
    await Promise.all([store.load(), loadPhrasebookPreview()]);
    renderSidebarAndBreadcrumb();
    renderMain();
  })();
})();
