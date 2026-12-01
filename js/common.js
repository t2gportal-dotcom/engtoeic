/* Shared utilities, header/drawer/sidebar shell, Dark Mode switch & speech synthesis */
window.BT_TOEIC_APP = (function () {
  "use strict";

  const STORAGE_KEYS = {
    completed: "bt_toeic_completed_v2",
    grammarCompleted: "bt_toeic_grammar_completed_v1",
    theme: "bt_toeic_theme_v1",
    notes: "bt_toeic_notes_v1",
    tempPodcastQueue: "bt_toeic_temp_podcast_queue_v1"
  };

  const DATA = window.BT_TOEIC_DATA;
  const VOCAB_LISTS = DATA.buildVocabLists();
  const ALL_WORDS_FLAT = VOCAB_LISTS.flatMap((list) =>
    list.words.map((w) => ({ ...w, listNumber: list.number, listTitle: list.title }))
  );
  const TOTAL_ACTIVITIES = VOCAB_LISTS.reduce((sum, l) => sum + l.activities.length, 0);

  const ICONS = {
    note: `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>`,
    play: `<svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>`,
    book: `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>`,
    pencil: `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>`,
    check: `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
    search: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>`,
    caretRight: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>`,
    speaker: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`,
    shuffle: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"></polyline><line x1="4" y1="20" x2="21" y2="3"></line><polyline points="21 16 21 21 16 21"></polyline><line x1="15" y1="15" x2="21" y2="21"></line><line x1="4" y1="4" x2="9" y2="9"></line></svg>`
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatExampleHtml(rawEx) {
    const escaped = escapeHtml(rawEx);
    const withHighlight = escaped.replace(/\[([^\]]+)\]/g, `<span class="example-highlight">[$1]</span>`);
    return withHighlight.replace(/(\(=Dịch:[\s\S]*?\))/gi, `<span class="example-translation">$1</span>`);
  }

  function getQueryParam(name, fallback) {
    const params = new URLSearchParams(window.location.search);
    return params.get(name) || fallback;
  }

  function getListByNumber(num) {
    const n = Math.min(Math.max(parseInt(num, 10) || 1, 1), VOCAB_LISTS.length);
    return VOCAB_LISTS.find((l) => l.number === n) || VOCAB_LISTS[0];
  }

  function loadCompletedSet() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.completed);
      if (saved) {
        const arr = JSON.parse(saved);
        if (Array.isArray(arr)) return new Set(arr);
      }
    } catch (_) {
      /* ignore */
    }
    return new Set(DATA.defaultCompletedIds);
  }

  function saveCompletedSet(set) {
    try {
      localStorage.setItem(STORAGE_KEYS.completed, JSON.stringify([...set]));
    } catch (_) {
      /* ignore */
    }
  }

  function loadGrammarCompletedSet() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.grammarCompleted);
      if (saved) {
        const arr = JSON.parse(saved);
        if (Array.isArray(arr)) return new Set(arr);
      }
    } catch (_) {
      /* ignore */
    }
    return new Set();
  }

  function saveGrammarCompletedSet(set) {
    try {
      localStorage.setItem(STORAGE_KEYS.grammarCompleted, JSON.stringify([...set]));
    } catch (_) {
      /* ignore */
    }
  }

  function loadPartCompletedSet(partKey) {
    try {
      const saved = localStorage.getItem(`bt_toeic_${partKey}_completed_v1`);
      if (saved) {
        const arr = JSON.parse(saved);
        if (Array.isArray(arr)) return new Set(arr);
      }
    } catch (_) {
      /* ignore */
    }
    return new Set();
  }

  function savePartCompletedSet(partKey, set) {
    try {
      localStorage.setItem(`bt_toeic_${partKey}_completed_v1`, JSON.stringify([...set]));
    } catch (_) {
      /* ignore */
    }
  }

  /* Temporary Passive Listening (Podcast) Queue — shared across TOEIC & Software vocab */
  function makeTempQueueId(source, scopeId, word) {
    const src = String(source || "toeic").toLowerCase();
    const scope = String(scopeId || "").trim().toLowerCase();
    const w = String(word || "").trim().toLowerCase();
    return `${src}:${scope}:${w}`;
  }

  function loadTempPodcastQueue() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.tempPodcastQueue);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      return arr.filter((item) => item && typeof item.id === "string" && typeof item.word === "string" && item.word.trim());
    } catch (_) {
      return [];
    }
  }

  function saveTempPodcastQueue(items) {
    try {
      const clean = Array.isArray(items) ? items : [];
      localStorage.setItem(STORAGE_KEYS.tempPodcastQueue, JSON.stringify(clean));
    } catch (_) {
      /* ignore */
    }
  }

  function isInTempPodcastQueue(id) {
    if (!id) return false;
    return loadTempPodcastQueue().some((item) => item.id === id);
  }

  function toggleTempPodcastItem(rawItem) {
    if (!rawItem || !rawItem.id || !rawItem.word) {
      return { added: false, count: loadTempPodcastQueue().length };
    }
    const queue = loadTempPodcastQueue();
    const idx = queue.findIndex((x) => x.id === rawItem.id);
    if (idx >= 0) {
      queue.splice(idx, 1);
      saveTempPodcastQueue(queue);
      return { added: false, count: queue.length };
    }
    queue.push({
      id: String(rawItem.id),
      source: rawItem.source === "software" ? "software" : rawItem.source === "starter" ? "starter" : "toeic",
      sourceLabel: String(rawItem.sourceLabel || ""),
      listNumber: rawItem.listNumber || null,
      topicId: rawItem.topicId || null,
      word: String(rawItem.word),
      pos: String(rawItem.pos || ""),
      phonetic: String(rawItem.phonetic || ""),
      meaning: String(rawItem.meaning || ""),
      examples: Array.isArray(rawItem.examples) ? rawItem.examples.slice(0, 3) : [],
      image: rawItem.image ? String(rawItem.image) : "",
      addedAt: Date.now()
    });
    saveTempPodcastQueue(queue);
    return { added: true, count: queue.length };
  }

  function removeTempPodcastItem(id) {
    const queue = loadTempPodcastQueue().filter((x) => x.id !== id);
    saveTempPodcastQueue(queue);
    return queue.length;
  }

  function clearTempPodcastQueue(sourceFilter) {
    if (sourceFilter === "toeic" || sourceFilter === "software" || sourceFilter === "starter") {
      const remaining = loadTempPodcastQueue().filter((x) => x.source !== sourceFilter);
      saveTempPodcastQueue(remaining);
      return remaining;
    }
    saveTempPodcastQueue([]);
    return [];
  }

  function getMenuHref(menuId) {
    if (menuId === "daily-routine") return "daily-routine.html";
    if (menuId === "phrasebook") return "phrasebook.html";
    if (menuId === "vocab-toeic") return "index.html";
    if (menuId === "toeic-tong-hop") return "toeic-tong-hop.html";
    if (menuId === "software-vocab") return "software-vocab.html";
    if (menuId === "grammar-toeic") return "grammar.html";
    if (menuId === "dictation-toeic") return "toeic-dictation.html";
    if (menuId === "review-flashcards") return "flashcard-review-hub.html";
    if (menuId === "podcast-vocab") return "podcast.html?list=1";
    if (menuId === "speaking-reflex") return "speaking.html";
    const partMatch = /^part-([1-7])$/.exec(menuId);
    if (partMatch) return `part.html?part=${partMatch[1]}`;
    return `index.html?menu=${encodeURIComponent(menuId)}`;
  }

  function getCachedDailyStreak() {
    try {
      const raw = localStorage.getItem("bt_toeic_db_daily-routine_v1");
      if (!raw) return 0;
      const parsed = JSON.parse(raw);
      const dates = Array.isArray(parsed && parsed.completedDates) ? parsed.completedDates : [];
      if (!dates.length) return 0;
      const set = new Set(dates);
      const pad = (n) => (n < 10 ? "0" + n : String(n));
      const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      const cursor = new Date();
      if (!set.has(fmt(cursor))) {
        cursor.setDate(cursor.getDate() - 1);
      }
      let streak = 0;
      while (set.has(fmt(cursor))) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      }
      return streak;
    } catch (_) {
      return 0;
    }
  }

  function renderCourseSidebar(containerEl, activeMenuId) {
    if (!containerEl) return;
    const sections = DATA.course.menuSections || [{ id: "all", label: "" }];
    const streak = getCachedDailyStreak();

    containerEl.innerHTML = sections
      .map((sec, sIdx) => {
        const items = DATA.course.menus.filter((m) => (m.section || "all") === sec.id);
        if (!items.length) return "";
        const headingHtml = sec.label
          ? `<div class="sidebar-section-heading${sIdx > 0 ? " has-divider" : ""}">${escapeHtml(sec.label)}</div>`
          : "";
        const linksHtml = items
          .map((menu) => {
            const isActive = menu.id === activeMenuId;
            const badgeHtml =
              menu.id === "daily-routine" && streak > 0
                ? `<span class="sidebar-streak-pill" title="Chuỗi ${streak} ngày học liên tiếp">${streak}d</span>`
                : "";
            return `
              <a href="${getMenuHref(menu.id)}" class="learncourse-sidebar-item${isActive ? " is-active" : ""}">
                <span>${escapeHtml(menu.title)}</span>
                ${badgeHtml}
              </a>
            `;
          })
          .join("");
        return headingHtml + linksHtml;
      })
      .join("");
  }

  function getProgressStats(completedSet) {
    const completed = completedSet.size;
    const percent = TOTAL_ACTIVITIES > 0 ? Math.floor((completed / TOTAL_ACTIVITIES) * 100) : 0;
    return { completed, total: TOTAL_ACTIVITIES, percent };
  }

  function showToast(message) {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 2400);
  }

  function speakText(text, lang) {
    if (!("speechSynthesis" in window)) {
      showToast("Trình duyệt không hỗ trợ phát âm tự động");
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const cleaned = String(text)
        .replace(/\(=Dịch:[\s\S]*?\)/gi, "")
        .replace(/[\[\]]/g, "")
        .trim();
      if (!cleaned) return;
      const utter = new SpeechSynthesisUtterance(cleaned);
      utter.lang = lang || "en-US";
      let savedRate = 0.95;
      try {
        const r = parseFloat(localStorage.getItem("bt_toeic_speech_rate_v1"));
        if (r === 0.72 || r === 0.95) savedRate = r;
      } catch (_) {
        /* ignore */
      }
      utter.rate = savedRate;
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => v.lang.toLowerCase() === utter.lang.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(utter.lang.slice(0, 2).toLowerCase()));
      if (preferred) utter.voice = preferred;
      window.speechSynthesis.speak(utter);
    } catch (_) {
      showToast("Không thể phát âm thanh lúc này");
    }
  }

  /* Theme Management */
  function getTheme() {
    try {
      return localStorage.getItem(STORAGE_KEYS.theme) || "light";
    } catch (_) {
      return "light";
    }
  }

  function applyTheme(theme) {
    const t = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", t);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, t);
    } catch (_) {
      /* ignore */
    }
    const switchBtn = document.getElementById("darkModeSwitch");
    if (switchBtn) {
      switchBtn.setAttribute("aria-checked", String(t === "dark"));
      const label = switchBtn.querySelector(".darkmode-switch-label");
      if (label) label.textContent = t === "dark" ? "Dark Mode" : "Light Mode";
    }
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute("content", t === "dark" ? "#0b1120" : "#4f46e5");
    }
  }

  /* Register PWA Service Worker when served over HTTPS or localhost */
  function registerServiceWorker() {
    if (
      "serviceWorker" in navigator &&
      (window.location.protocol === "https:" ||
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1")
    ) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  }

  /* Render shared Top Navbar + Right Drawer + Floating Elevator + Modal */
  function initSharedShell(options) {
    const opts = options || {};
    applyTheme(getTheme());
    registerServiceWorker();

    const canVideo = Boolean(window.BT_TOEIC_AUTH && window.BT_TOEIC_AUTH.canAccessVideos && window.BT_TOEIC_AUTH.canAccessVideos());
    if (!canVideo) {
      document.querySelectorAll('a[href="videos.html"]').forEach((link) => {
        const li = link.closest("li");
        if (li && li.parentElement && li.parentElement.classList.contains("topnav-links")) {
          li.remove();
        } else {
          link.remove();
        }
      });
    }

    const switchBtn = document.getElementById("darkModeSwitch");
    if (switchBtn && !document.querySelector(".mobile-topnav-pill")) {
      const topnavRight = switchBtn.parentElement;
      if (topnavRight) {
        if (canVideo) {
          const mobileVideoLink = document.createElement("a");
          mobileVideoLink.href = "videos.html";
          mobileVideoLink.className = "mobile-topnav-pill";
          mobileVideoLink.textContent = "Video";
          topnavRight.insertBefore(mobileVideoLink, switchBtn);
        }
        const mobileStarterLink = document.createElement("a");
        mobileStarterLink.href = "starter.html";
        mobileStarterLink.className = "mobile-topnav-pill";
        mobileStarterLink.textContent = "Starter";
        topnavRight.insertBefore(mobileStarterLink, switchBtn);

        const mobileComicLink = document.createElement("a");
        mobileComicLink.href = "comic.html";
        mobileComicLink.className = "mobile-topnav-pill";
        mobileComicLink.textContent = "Comic";
        topnavRight.insertBefore(mobileComicLink, switchBtn);
      }
    }
    if (switchBtn) {
      switchBtn.addEventListener("click", () => {
        const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        applyTheme(next);
        showToast(next === "dark" ? "Đã bật Dark Mode" : "Đã chuyển sang Light Mode");
      });
    }

    /* Delegated audio speaker buttons */
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-speak]");
      if (!btn) return;
      e.stopPropagation();
      speakText(btn.dataset.speak, btn.dataset.lang || "en-US");
    });

    /* Sidebar collapse & mobile drawer */
    const wrapper = document.getElementById("learnCourseWrapper");
    const sidebarToggleBtn = document.getElementById("sidebarToggleBtn");
    const mobileSidebarBtn = document.getElementById("mobileSidebarBtn");
    const sidebarBackdrop = document.getElementById("sidebarBackdrop");

    if (sidebarToggleBtn && wrapper) {
      sidebarToggleBtn.addEventListener("click", () => {
        if (window.innerWidth <= 900) wrapper.classList.remove("is-mobile-open");
        else wrapper.classList.toggle("is-toggled");
      });
    }
    if (mobileSidebarBtn && wrapper) {
      mobileSidebarBtn.addEventListener("click", () => wrapper.classList.toggle("is-mobile-open"));
    }
    if (sidebarBackdrop && wrapper) {
      sidebarBackdrop.addEventListener("click", () => wrapper.classList.remove("is-mobile-open"));
    }

    /* User dropdown (sync logged-in user + inject Reminder Settings + Logout action) */
    const userMenuBtn = document.getElementById("userMenuBtn");
    const userDropdown = document.getElementById("userDropdown");
    if (userMenuBtn && userDropdown) {
      if (window.BT_TOEIC_AUTH) {
        const session = window.BT_TOEIC_AUTH.getSession();
        if (session) {
          const nameEl = userDropdown.querySelector(".user-dropdown-name");
          const subEl = userDropdown.querySelector(".user-dropdown-sub");
          if (nameEl) nameEl.textContent = session.displayName;
          if (subEl) subEl.textContent = `BT • ${session.role}`;
        }
      }

      if (!userDropdown.querySelector("[data-action='reminder-settings']")) {
        const remLink = document.createElement("a");
        remLink.href = "#";
        remLink.className = "user-dropdown-item reminder-menu-item";
        remLink.dataset.action = "reminder-settings";
        remLink.innerHTML = `<span>Cài đặt nhắc nhở học</span><span class="reminder-menu-pill" id="reminderMenuPill">Tắt</span>`;
        userDropdown.appendChild(remLink);
      }

      if (window.BT_TOEIC_AUTH && !userDropdown.querySelector("[data-action='logout']")) {
        const logoutLink = document.createElement("a");
        logoutLink.href = "#";
        logoutLink.className = "user-dropdown-item text-danger";
        logoutLink.dataset.action = "logout";
        logoutLink.textContent = "Đăng xuất";
        userDropdown.appendChild(logoutLink);
      }

      userMenuBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const willOpen = userDropdown.hidden;
        userDropdown.hidden = !willOpen;
        userMenuBtn.setAttribute("aria-expanded", String(willOpen));
        if (willOpen) syncReminderMenuUi();
      });
      document.addEventListener("click", (e) => {
        if (!userDropdown.hidden && !e.target.closest(".user-menu-wrapper")) {
          userDropdown.hidden = true;
          userMenuBtn.setAttribute("aria-expanded", "false");
        }
      });
      userDropdown.addEventListener("click", (e) => {
        const item = e.target.closest(".user-dropdown-item");
        if (!item) return;
        const action = item.dataset.action;
        if (!action) return;
        e.preventDefault();
        userDropdown.hidden = true;
        if (action === "reminder-settings") {
          openReminderSettingsModal();
        } else if (action === "logout" && window.BT_TOEIC_AUTH) {
          window.BT_TOEIC_AUTH.logout();
        } else if (action === "reset-progress") {
          saveCompletedSet(new Set(DATA.defaultCompletedIds));
          showToast("Đã đặt lại tiến độ về trạng thái ban đầu");
          if (typeof opts.onProgressReset === "function") opts.onProgressReset();
        } else {
          showToast(`Đã chọn: ${item.textContent.trim()}`);
        }
      });
    }

    initStudyReminderEngine();

    /* Right Drawer (Dictionary & Notes) */
    const rightDrawer = document.getElementById("rightDrawer");
    const rightDrawerBody = document.getElementById("rightDrawerBody");
    const openDrawerBtn = document.getElementById("openDrawerBtn");
    const closeDrawerBtn = document.getElementById("closeDrawerBtn");
    const elevatorDictBtn = document.getElementById("elevatorDictBtn");
    const elevatorNotesBtn = document.getElementById("elevatorNotesBtn");
    const elevatorTopBtn = document.getElementById("elevatorTopBtn");
    const mainScrollArea = document.getElementById("mainScrollArea");

    let activeDrawerTab = "dict";
    let dictQuery = "";

    function syncDrawerTabs() {
      if (!rightDrawer) return;
      rightDrawer.querySelectorAll(".drawer-tab").forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.drawerTab === activeDrawerTab);
      });
    }

    function renderDrawerBody() {
      if (!rightDrawerBody) return;
      if (activeDrawerTab === "dict") {
        const q = dictQuery.trim().toLowerCase();
        const matches = q
          ? ALL_WORDS_FLAT.filter(
              (w) => w.word.toLowerCase().includes(q) || w.meaning.toLowerCase().includes(q)
            ).slice(0, 30)
          : ALL_WORDS_FLAT.slice(0, 20);

        rightDrawerBody.innerHTML = `
          <form class="drawer-search" id="drawerDictForm">
            <input type="text" class="form-control" id="drawerDictInput" placeholder="Tra trong ${ALL_WORDS_FLAT.length} từ TOEIC..." value="${escapeHtml(dictQuery)}" />
          </form>
          <div class="vocab-preview-list">
            ${
              matches.length > 0
                ? matches
                    .map(
                      (w) => `
                    <div class="vocab-preview-item">
                      <div class="vocab-word-row">
                        <a href="flashcards.html?list=${w.listNumber}" class="vocab-word">${escapeHtml(w.word)}</a>
                        <span class="vocab-phonetic">${escapeHtml(w.phonetic)}</span>
                        ${w.pos ? `<span class="vocab-pos">${escapeHtml(w.pos)}</span>` : ""}
                        <button type="button" class="audio-btn audio-btn-inline" data-speak="${escapeHtml(w.word)}" data-lang="en-US" title="Phát âm">${ICONS.speaker}</button>
                      </div>
                      <div class="vocab-meaning">${escapeHtml(w.meaning.split("\n")[0])}</div>
                      <div style="font-size:11px; color:var(--color-text-muted); margin-top:4px;">${escapeHtml(w.listTitle)}</div>
                    </div>
                  `
                    )
                    .join("")
                : `<div class="empty-state" style="padding:20px 0;"><p>Không tìm thấy từ "${escapeHtml(dictQuery)}".</p></div>`
            }
          </div>
        `;
        const dictInput = document.getElementById("drawerDictInput");
        if (dictInput) {
          dictInput.addEventListener("input", (e) => {
            dictQuery = e.target.value;
            renderDrawerBody();
            const refreshed = document.getElementById("drawerDictInput");
            if (refreshed) {
              refreshed.focus();
              refreshed.setSelectionRange(refreshed.value.length, refreshed.value.length);
            }
          });
        }
      } else {
        let savedNotes = "";
        try {
          savedNotes = localStorage.getItem(STORAGE_KEYS.notes) || "";
        } catch (_) {
          /* ignore */
        }
        rightDrawerBody.innerHTML = `
          <textarea class="drawer-textarea" id="lessonNotesTextarea" placeholder="Ghi chú từ vựng khó nhớ hoặc mẹo học TOEIC của bạn tại đây...">${escapeHtml(savedNotes)}</textarea>
          <div class="drawer-hint">Ghi chú được tự động lưu trên trình duyệt của bạn.</div>
        `;
        const textarea = document.getElementById("lessonNotesTextarea");
        if (textarea) {
          textarea.addEventListener("input", (e) => {
            try {
              localStorage.setItem(STORAGE_KEYS.notes, e.target.value);
            } catch (_) {
              /* ignore */
            }
          });
        }
      }
    }

    function openDrawer(tab) {
      if (!rightDrawer) return;
      activeDrawerTab = tab || activeDrawerTab;
      rightDrawer.hidden = false;
      syncDrawerTabs();
      renderDrawerBody();
    }

    function closeDrawer() {
      if (rightDrawer) rightDrawer.hidden = true;
    }

    if (openDrawerBtn) {
      openDrawerBtn.addEventListener("click", () => {
        if (rightDrawer.hidden) openDrawer("dict");
        else closeDrawer();
      });
    }
    if (closeDrawerBtn) closeDrawerBtn.addEventListener("click", closeDrawer);
    if (elevatorDictBtn) elevatorDictBtn.addEventListener("click", () => openDrawer("dict"));
    if (elevatorNotesBtn) elevatorNotesBtn.addEventListener("click", () => openDrawer("notes"));
    if (elevatorTopBtn && mainScrollArea) {
      elevatorTopBtn.addEventListener("click", () => mainScrollArea.scrollTo({ top: 0, behavior: "smooth" }));
    }
    if (rightDrawer) {
      rightDrawer.querySelectorAll(".drawer-tab").forEach((tabBtn) => {
        tabBtn.addEventListener("click", () => {
          activeDrawerTab = tabBtn.dataset.drawerTab;
          syncDrawerTabs();
          renderDrawerBody();
        });
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeDrawer();
        if (userDropdown) userDropdown.hidden = true;
      }
    });

    document.querySelectorAll(".topnav-link").forEach((link) => {
      if (link.getAttribute("href") === "#") {
        link.addEventListener("click", (e) => {
          e.preventDefault();
          showToast(`Điều hướng: ${link.textContent.trim()}`);
        });
      }
    });
  }

  /* ========================================================================
     Global Study Reminder Notification Engine (Works across all pages)
     ======================================================================== */
  const REMINDER_STORAGE_KEY = "bt_toeic_study_reminder_v1";
  const REMINDER_TARGETS = [
    { id: "software-vocab", label: "Từ vựng Software (.NET & AWS)", href: "software-vocab.html" },
    { id: "flashcards", label: "Từ vựng TOEIC (Flashcards)", href: "flashcards.html?list=1" },
    { id: "daily-routine", label: "Lộ trình 60 - 120 phút / ngày", href: "daily-routine.html" },
    { id: "phrasebook", label: "Mẫu câu sinh tồn Dev Remote", href: "phrasebook.html" },
    { id: "speaking", label: "Luyện phản xạ Speaking 30s", href: "speaking.html?cat=software" }
  ];

  const DEFAULT_REMINDER = {
    enabled: false,
    intervalMin: 15,
    target: "software-vocab",
    includeWord: true,
    sound: true,
    nextTriggerAt: 0,
    lastFiredAt: 0
  };

  let reminderTickId = null;
  let modalCountdownId = null;

  function loadReminderConfig() {
    try {
      const parsed = JSON.parse(localStorage.getItem(REMINDER_STORAGE_KEY) || "null");
      if (parsed && typeof parsed === "object") {
        return {
          ...DEFAULT_REMINDER,
          ...parsed,
          intervalMin: Math.min(240, Math.max(1, parseInt(parsed.intervalMin, 10) || 15))
        };
      }
    } catch (_) {}
    return { ...DEFAULT_REMINDER };
  }

  function saveReminderConfig(cfg) {
    try {
      localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(cfg));
    } catch (_) {}
  }

  function getReminderTargetInfo(targetId) {
    return REMINDER_TARGETS.find((t) => t.id === targetId) || REMINDER_TARGETS[0];
  }

  function formatRemainingMs(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m} phút ${s < 10 ? "0" : ""}${s} giây`;
  }

  function playReminderChime() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const notes = [587.33, 880]; // D5 -> A5 gentle pleasant chime
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        const t0 = ctx.currentTime + i * 0.16;
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.exponentialRampToValueAtTime(0.1, t0 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.36);
      });
      setTimeout(() => {
        try {
          ctx.close();
        } catch (_) {}
      }, 900);
    } catch (_) {}
  }

  function pickRandomReminderWord() {
    if (window.BT_TOEIC_SW_VOCAB_DATA && Array.isArray(window.BT_TOEIC_SW_VOCAB_DATA.topics)) {
      const swWords = window.BT_TOEIC_SW_VOCAB_DATA.topics.flatMap((t) => t.words || []);
      if (swWords.length > 0) {
        return swWords[Math.floor(Math.random() * swWords.length)];
      }
    }
    if (ALL_WORDS_FLAT.length > 0) {
      return ALL_WORDS_FLAT[Math.floor(Math.random() * ALL_WORDS_FLAT.length)];
    }
    return null;
  }

  function buildReminderContent(cfg) {
    const targetInfo = getReminderTargetInfo(cfg.target);
    const title = "Đã đến lúc ôn từ vựng rồi!";
    let body = `Nghỉ tay 3 phút ôn "${targetInfo.label}" để giữ phản xạ tiếng Anh nhé!`;
    if (cfg.includeWord) {
      const w = pickRandomReminderWord();
      if (w) {
        const shortMeaning = String(w.meaning || "").split("\n")[0].trim();
        body = `Từ gợi nhớ: "${w.word}" ${w.phonetic || ""} — ${shortMeaning}. Bấm để học ${targetInfo.label}!`;
      }
    }
    return { title, body, href: targetInfo.href, targetLabel: targetInfo.label };
  }

  function showInAppReminderPopup(content) {
    const existing = document.getElementById("btStudyReminderPopup");
    if (existing) existing.remove();

    const popup = document.createElement("div");
    popup.id = "btStudyReminderPopup";
    popup.className = "rem-floating-popup";
    popup.setAttribute("role", "alert");
    popup.innerHTML = `
      <div class="rem-floating-top">
        <div class="rem-floating-title">${escapeHtml(content.title)}</div>
        <button type="button" class="drawer-close-btn" id="remPopupCloseBtn" aria-label="Đóng" style="width:26px; height:26px; font-size:18px;">&times;</button>
      </div>
      <div class="rem-floating-body">${escapeHtml(content.body)}</div>
      <div class="rem-floating-actions">
        <a href="${escapeHtml(content.href)}" class="btn btn-primary" style="height:34px; padding:0 14px; font-size:12.5px;">Học ngay &rarr;</a>
        <button type="button" class="btn btn-outline" id="remSnoozeBtn" style="height:34px; padding:0 12px; font-size:12.5px;">Nhắc lại sau 5p</button>
      </div>
    `;
    document.body.appendChild(popup);

    const closeBtn = document.getElementById("remPopupCloseBtn");
    const snoozeBtn = document.getElementById("remSnoozeBtn");
    if (closeBtn) closeBtn.addEventListener("click", () => popup.remove());
    if (snoozeBtn) {
      snoozeBtn.addEventListener("click", () => {
        const cfg = loadReminderConfig();
        cfg.enabled = true;
        cfg.nextTriggerAt = Date.now() + 5 * 60 * 1000;
        saveReminderConfig(cfg);
        syncReminderMenuUi();
        popup.remove();
        showToast("Đã hẹn nhắc lại sau 5 phút!");
      });
    }
  }

  function fireStudyReminder(isTest) {
    const cfg = loadReminderConfig();
    const content = buildReminderContent(cfg);

    if (cfg.sound) playReminderChime();
    showInAppReminderPopup(content);

    if ("Notification" in window && Notification.permission === "granted") {
      const notifOpts = {
        body: content.body,
        icon: "assets/icons/icon-192.png",
        badge: "assets/icons/icon-192.png",
        tag: isTest ? "bt-study-reminder-test" : "bt-study-reminder",
        renotify: true,
        data: { href: content.href }
      };

      const fallbackNative = () => {
        try {
          const n = new Notification(content.title, notifOpts);
          n.onclick = () => {
            window.focus();
            window.location.href = content.href;
            n.close();
          };
        } catch (_) {}
      };

      if ("serviceWorker" in navigator) {
        navigator.serviceWorker
          .getRegistration()
          .then((reg) => {
            if (reg && typeof reg.showNotification === "function") {
              reg.showNotification(content.title, notifOpts).catch(fallbackNative);
            } else {
              fallbackNative();
            }
          })
          .catch(fallbackNative);
      } else {
        fallbackNative();
      }
    }
  }

  function syncReminderMenuUi() {
    const cfg = loadReminderConfig();
    const pill = document.getElementById("reminderMenuPill");
    if (pill) {
      pill.textContent = cfg.enabled ? `Mỗi ${cfg.intervalMin}p` : "Đang tắt";
      pill.classList.toggle("is-on", cfg.enabled);
    }

    const badge = document.querySelector("#userMenuBtn .notif-badge");
    if (badge) {
      badge.textContent = cfg.enabled ? `${cfg.intervalMin}p` : "1";
      badge.style.backgroundColor = cfg.enabled ? "var(--color-success)" : "";
      badge.title = cfg.enabled ? `Đang bật nhắc học mỗi ${cfg.intervalMin} phút` : "";
    }

    const notifTitle = document.querySelector("#userDropdown .notif-title");
    const notifDesc = document.querySelector("#userDropdown .notif-desc");
    if (notifTitle && notifDesc) {
      if (cfg.enabled && cfg.nextTriggerAt > Date.now()) {
        notifTitle.textContent = `Nhắc học tự động • Mỗi ${cfg.intervalMin} phút`;
        notifDesc.textContent = `Lần nhắc tiếp theo sau ${formatRemainingMs(cfg.nextTriggerAt - Date.now())}.`;
      } else {
        notifTitle.textContent = "Nhắc nhở học từ vựng";
        notifDesc.textContent = "Bấm Cài đặt nhắc nhở học bên dưới để hẹn thông báo định kỳ!";
      }
    }
  }

  function checkAndTriggerReminder() {
    const cfg = loadReminderConfig();
    if (!cfg.enabled) return;

    const now = Date.now();
    if (!cfg.nextTriggerAt) {
      cfg.nextTriggerAt = now + cfg.intervalMin * 60 * 1000;
      saveReminderConfig(cfg);
      return;
    }

    if (now >= cfg.nextTriggerAt) {
      // Cross-tab deduplication: skip if another tab already fired in last 8 seconds
      if (cfg.lastFiredAt && now - cfg.lastFiredAt < 8000) return;
      cfg.lastFiredAt = now;
      cfg.nextTriggerAt = now + cfg.intervalMin * 60 * 1000;
      saveReminderConfig(cfg);
      syncReminderMenuUi();
      fireStudyReminder(false);
    }
  }

  function initStudyReminderEngine() {
    syncReminderMenuUi();
    if (reminderTickId !== null) clearInterval(reminderTickId);
    reminderTickId = setInterval(checkAndTriggerReminder, 4000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        checkAndTriggerReminder();
        syncReminderMenuUi();
      }
    });
    window.addEventListener("storage", (e) => {
      if (e.key === REMINDER_STORAGE_KEY) syncReminderMenuUi();
    });
  }

  function ensureReminderModal() {
    let modal = document.getElementById("studyReminderModal");
    if (modal) return modal;

    modal = document.createElement("div");
    modal.id = "studyReminderModal";
    modal.className = "modal-overlay";
    modal.hidden = true;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "remModalTitle");
    modal.innerHTML = `
      <div class="modal-card" style="max-width: 520px;">
        <div class="modal-header">
          <div>
            <div class="modal-eyebrow">Nhắc học tự động</div>
            <h3 class="modal-title" id="remModalTitle">Cài đặt thông báo nhắc nhở học</h3>
          </div>
          <button type="button" class="modal-close-btn" id="remModalCloseBtn" aria-label="Đóng">&times;</button>
        </div>
        <div class="modal-body" id="remModalBody" style="max-height: 70vh;"></div>
        <div class="modal-footer" style="justify-content: space-between; flex-wrap: wrap;">
          <button type="button" class="btn btn-outline" id="remTestBtn" style="height:38px; padding:0 14px;">Gửi thử thông báo</button>
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            <button type="button" class="btn btn-outline" id="remCancelBtn" style="height:38px; padding:0 14px;">Đóng</button>
            <button type="button" class="btn btn-primary" id="remSaveBtn" style="height:38px; padding:0 18px;">Lưu cài đặt</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const closeModal = () => {
      modal.hidden = true;
      if (modalCountdownId) {
        clearInterval(modalCountdownId);
        modalCountdownId = null;
      }
    };

    modal.querySelector("#remModalCloseBtn").addEventListener("click", closeModal);
    modal.querySelector("#remCancelBtn").addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !modal.hidden) closeModal();
    });

    modal.querySelector("#remTestBtn").addEventListener("click", async () => {
      if ("Notification" in window && Notification.permission === "default") {
        try {
          await Notification.requestPermission();
        } catch (_) {}
      }
      fireStudyReminder(true);
      renderReminderModalBody(loadReminderConfig());
    });

    modal.querySelector("#remSaveBtn").addEventListener("click", async () => {
      const enabledEl = document.getElementById("remEnabledInput");
      const customMinEl = document.getElementById("remCustomMinInput");
      const targetEl = document.getElementById("remTargetSelect");
      const includeWordEl = document.getElementById("remIncludeWordInput");
      const soundEl = document.getElementById("remSoundInput");

      const enabled = Boolean(enabledEl && enabledEl.checked);
      const intervalMin = Math.min(240, Math.max(1, parseInt(customMinEl ? customMinEl.value : "15", 10) || 15));
      const target = targetEl ? targetEl.value : "software-vocab";
      const includeWord = Boolean(includeWordEl && includeWordEl.checked);
      const sound = Boolean(soundEl && soundEl.checked);

      if (enabled && "Notification" in window && Notification.permission === "default") {
        try {
          await Notification.requestPermission();
        } catch (_) {}
      }

      const nextCfg = {
        enabled,
        intervalMin,
        target,
        includeWord,
        sound,
        nextTriggerAt: enabled ? Date.now() + intervalMin * 60 * 1000 : 0,
        lastFiredAt: 0
      };
      saveReminderConfig(nextCfg);
      syncReminderMenuUi();
      closeModal();
      showToast(
        enabled
          ? `Đã bật nhắc học mỗi ${intervalMin} phút!`
          : "Đã tắt thông báo nhắc nhở học."
      );
    });

    return modal;
  }

  function renderReminderModalBody(draft) {
    const body = document.getElementById("remModalBody");
    if (!body) return;
    const perm = "Notification" in window ? Notification.permission : "unsupported";
    let permHtml = "";
    if (perm === "granted") {
      permHtml = `
        <div class="rem-perm-box is-granted">
          <span><strong>Đã bật thông báo hệ thống (Windows/OS)</strong> — Thông báo sẽ hiện nổi ngay cả khi bạn đang code ở ứng dụng khác (chỉ cần giữ tab web mở ở nền).</span>
        </div>
      `;
    } else if (perm === "default") {
      permHtml = `
        <div class="rem-perm-box">
          <span>Cho phép thông báo ngoài trình duyệt để nhắc bạn kể cả khi đang làm việc ở cửa sổ khác.</span>
          <button type="button" class="btn btn-primary" id="remRequestPermBtn" style="height:32px; padding:0 12px; font-size:12px;">Cho phép ngay</button>
        </div>
      `;
    } else if (perm === "denied") {
      permHtml = `
        <div class="rem-perm-box" style="border-color:rgba(239,68,68,0.4);">
          <span>Trình duyệt đang chặn thông báo. Bấm vào biểu tượng ổ khóa trên thanh địa chỉ &rarr; bật <strong>Notifications</strong> (khi chưa bật, web vẫn hiện thẻ nhắc trong tab).</span>
        </div>
      `;
    } else {
      permHtml = `
        <div class="rem-perm-box">
          <span>Trình duyệt không hỗ trợ OS Notification — web sẽ hiện khung nhắc nổi và phát chuông nhẹ ngay trên trang.</span>
        </div>
      `;
    }

    const presets = [5, 15, 30, 45, 60];
    body.innerHTML = `
      <div class="rem-toggle-card">
        <div>
          <div style="font-size:14px; font-weight:700; color:var(--color-text);">Bật nhắc nhở học từ vựng</div>
          <div style="font-size:12px; color:var(--color-text-secondary);">Tự động gửi thông báo lặp lại định kỳ khi bạn đang làm việc khác.</div>
        </div>
        <label class="rem-switch" aria-label="Bật tắt nhắc nhở học">
          <input type="checkbox" id="remEnabledInput"${draft.enabled ? " checked" : ""} />
          <span class="rem-switch-slider"></span>
        </label>
      </div>

      <div class="rem-row">
        <span class="rem-label">Nhắc lại sau mỗi (phút)</span>
        <div class="rem-pills">
          ${presets
            .map(
              (m) =>
                `<button type="button" class="pager-pill${draft.intervalMin === m ? " is-active" : ""}" data-rem-min="${m}">${m} phút</button>`
            )
            .join("")}
          <input type="number" class="rem-custom-min" id="remCustomMinInput" min="1" max="240" value="${draft.intervalMin}" title="Tự nhập số phút (1–240)" />
        </div>
      </div>

      <div class="rem-row">
        <label class="rem-label" for="remTargetSelect">Khi bấm vào thông báo sẽ mở</label>
        <select class="form-control" id="remTargetSelect" style="height:40px; padding:6px 12px;">
          ${REMINDER_TARGETS.map(
            (t) =>
              `<option value="${escapeHtml(t.id)}"${draft.target === t.id ? " selected" : ""}>${escapeHtml(t.label)}</option>`
          ).join("")}
        </select>
      </div>

      <div class="rem-row">
        <label class="rem-check-line">
          <input type="checkbox" id="remIncludeWordInput"${draft.includeWord ? " checked" : ""} />
          <span>Kèm 1 từ vựng ngẫu nhiên (phiên âm + nghĩa) ngay trong thông báo</span>
        </label>
        <label class="rem-check-line">
          <input type="checkbox" id="remSoundInput"${draft.sound ? " checked" : ""} />
          <span>Phát tiếng chuông nhẹ khi đến giờ nhắc</span>
        </label>
      </div>

      ${permHtml}

      <div class="rem-countdown-bar" id="remModalCountdown"${draft.enabled && draft.nextTriggerAt > Date.now() ? "" : " hidden"}>
        ${
          draft.enabled && draft.nextTriggerAt > Date.now()
            ? `Lần nhắc tiếp theo sau: ${formatRemainingMs(draft.nextTriggerAt - Date.now())}`
            : ""
        }
      </div>
    `;

    body.querySelectorAll("[data-rem-min]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = parseInt(btn.dataset.remMin, 10) || 15;
        const inp = document.getElementById("remCustomMinInput");
        if (inp) inp.value = String(m);
        body.querySelectorAll("[data-rem-min]").forEach((b) => {
          b.classList.toggle("is-active", parseInt(b.dataset.remMin, 10) === m);
        });
      });
    });

    const reqPermBtn = document.getElementById("remRequestPermBtn");
    if (reqPermBtn && "Notification" in window) {
      reqPermBtn.addEventListener("click", async () => {
        try {
          await Notification.requestPermission();
        } catch (_) {}
        const curDraft = {
          enabled: Boolean(document.getElementById("remEnabledInput")?.checked),
          intervalMin: parseInt(document.getElementById("remCustomMinInput")?.value || "15", 10) || 15,
          target: document.getElementById("remTargetSelect")?.value || "software-vocab",
          includeWord: Boolean(document.getElementById("remIncludeWordInput")?.checked),
          sound: Boolean(document.getElementById("remSoundInput")?.checked),
          nextTriggerAt: draft.nextTriggerAt
        };
        renderReminderModalBody(curDraft);
      });
    }
  }

  function openReminderSettingsModal() {
    const modal = ensureReminderModal();
    const cfg = loadReminderConfig();
    renderReminderModalBody(cfg);
    modal.hidden = false;

    if (modalCountdownId) clearInterval(modalCountdownId);
    modalCountdownId = setInterval(() => {
      const liveCfg = loadReminderConfig();
      const el = document.getElementById("remModalCountdown");
      if (!el) return;
      if (liveCfg.enabled && liveCfg.nextTriggerAt > Date.now()) {
        el.hidden = false;
        el.textContent = `Lần nhắc tiếp theo sau: ${formatRemainingMs(liveCfg.nextTriggerAt - Date.now())}`;
      } else {
        el.hidden = true;
      }
    }, 1000);
  }

  /* Shared Activity Preview Modal (for non-flashcard activities) */
  function createModalController(onStateChange) {
    const modal = document.getElementById("activityModal");
    const eyebrow = document.getElementById("modalEyebrow");
    const title = document.getElementById("modalTitle");
    const body = document.getElementById("modalBody");
    const closeBtn = document.getElementById("modalCloseBtn");
    const cancelBtn = document.getElementById("modalCancelBtn");
    const toggleDoneBtn = document.getElementById("modalToggleDoneBtn");

    let activeActivity = null;

    function close() {
      if (modal) modal.hidden = true;
      activeActivity = null;
    }

    function open(activityId) {
      let found = null;
      for (const list of VOCAB_LISTS) {
        const act = list.activities.find((a) => a.id === activityId);
        if (act) {
          found = { act, list };
          break;
        }
      }
      if (!found || !modal) return;
      activeActivity = found.act;
      const completedSet = loadCompletedSet();
      const isDone = completedSet.has(activeActivity.id);
      const previewWords = found.list.words.slice(0, 5);

      eyebrow.textContent = `Từ vựng TOEIC • ${activeActivity.listTitle}`;
      title.textContent = `${activeActivity.prefix} ${activeActivity.label}`;
      body.innerHTML = `
        <p style="margin: 0 0 14px; font-size: 14px; color: var(--color-text-secondary);">
          Bài luyện tập sử dụng bộ <strong>${found.list.wordCount} từ vựng thật</strong> của <strong>${escapeHtml(found.list.title)}</strong>. Dưới đây là 5 từ đầu tiên:
        </p>
        <div class="vocab-preview-list">
          ${previewWords
            .map(
              (w) => `
              <div class="vocab-preview-item">
                <div class="vocab-word-row">
                  <span class="vocab-word">${escapeHtml(w.word)}</span>
                  <span class="vocab-phonetic">${escapeHtml(w.phonetic)}</span>
                  ${w.pos ? `<span class="vocab-pos">${escapeHtml(w.pos)}</span>` : ""}
                </div>
                <div class="vocab-meaning">${escapeHtml(w.meaning.split("\n")[0])}</div>
              </div>
            `
            )
            .join("")}
        </div>
      `;
      toggleDoneBtn.textContent = isDone ? "Bỏ đánh dấu hoàn thành" : "Đánh dấu hoàn thành";
      toggleDoneBtn.className = isDone ? "btn btn-outline" : "btn btn-success";
      modal.hidden = false;
    }

    if (closeBtn) closeBtn.addEventListener("click", close);
    if (cancelBtn) cancelBtn.addEventListener("click", close);
    if (modal) {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) close();
      });
    }
    if (toggleDoneBtn) {
      toggleDoneBtn.addEventListener("click", () => {
        if (!activeActivity) return;
        const set = loadCompletedSet();
        if (set.has(activeActivity.id)) {
          set.delete(activeActivity.id);
          showToast(`Đã bỏ hoàn thành: ${activeActivity.listTitle} — ${activeActivity.label}`);
        } else {
          set.add(activeActivity.id);
          showToast(`Đã hoàn thành: ${activeActivity.listTitle} — ${activeActivity.label}`);
        }
        saveCompletedSet(set);
        close();
        if (typeof onStateChange === "function") onStateChange();
      });
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal && !modal.hidden) close();
    });

    return { open, close };
  }

  const VIDEO_UNLOCK_KEY = "bt_toeic_video_unlocked_v1";
  const VIDEO_PASSCODE = "2508";

  function isVideoUnlocked() {
    try {
      return sessionStorage.getItem(VIDEO_UNLOCK_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  function setVideoUnlocked(flag) {
    try {
      if (flag) sessionStorage.setItem(VIDEO_UNLOCK_KEY, "1");
      else sessionStorage.removeItem(VIDEO_UNLOCK_KEY);
    } catch (_) {
      /* ignore */
    }
  }

  function renderProtectedVideoStage(mountEl, opts) {
    const { videoId, title, label } = opts;
    if (!mountEl || !videoId) return;

    function render() {
      if (isVideoUnlocked()) {
        mountEl.innerHTML = `
          <div class="lecture-video-stage">
            <div class="yt-embed-shell">
              <div class="yt-embed-ratio">
                <iframe
                  src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0&modestbranding=1"
                  title="${escapeHtml(title)}"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerpolicy="strict-origin-when-cross-origin"
                  allowfullscreen
                ></iframe>
              </div>
              <div class="yt-embed-bar">
                <span>Video bài giảng: <strong>${escapeHtml(label || title)}</strong></span>
                <div style="display:flex; align-items:center; gap:10px;">
                  <button type="button" class="yt-relock-btn" id="relockVideoBtn">Khóa lại</button>
                  <a href="https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}" target="_blank" rel="noopener noreferrer" class="yt-external-link">Mở trên YouTube &nearr;</a>
                </div>
              </div>
            </div>
          </div>
        `;
        const relockBtn = document.getElementById("relockVideoBtn");
        if (relockBtn) {
          relockBtn.addEventListener("click", () => {
            setVideoUnlocked(false);
            render();
          });
        }
        return;
      }

      /* Default locked pure-black video stage */
      mountEl.innerHTML = `
        <div class="lecture-video-stage">
          <div class="yt-embed-shell">
            <div class="yt-embed-ratio">
              <div class="yt-locked-stage" id="ytLockedStage">
                <button type="button" class="yt-lock-trigger" id="ytLockTrigger">
                  <span class="yt-lock-circle" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                      <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                    </svg>
                  </span>
                  <span class="yt-lock-title">Nhấn để xem video bài giảng</span>
                  <span class="yt-lock-sub">Yêu cầu nhập mật khẩu để mở khóa</span>
                </button>

                <form class="yt-lock-form" id="ytLockForm" hidden>
                  <div class="yt-lock-title" style="margin-bottom:4px;">Nhập mật khẩu để xem video</div>
                  <div class="yt-lock-input-row">
                    <input type="password" class="yt-lock-input" id="ytLockInput" placeholder="••••" autocomplete="off" />
                    <button type="submit" class="btn btn-primary" style="height:38px; padding:0 16px;">Mở khóa</button>
                  </div>
                  <div class="yt-lock-error" id="ytLockError"></div>
                </form>
              </div>
            </div>
            <div class="yt-embed-bar">
              <span>Video bài giảng: <strong>${escapeHtml(label || title)}</strong></span>
              <span style="color:#94a3b8;">Đang khóa</span>
            </div>
          </div>
        </div>
      `;

      const stage = document.getElementById("ytLockedStage");
      const trigger = document.getElementById("ytLockTrigger");
      const form = document.getElementById("ytLockForm");
      const input = document.getElementById("ytLockInput");
      const errEl = document.getElementById("ytLockError");

      function showPasswordForm() {
        trigger.hidden = true;
        form.hidden = false;
        input.focus();
      }

      stage.addEventListener("click", (e) => {
        if (!form.hidden || e.target.closest(".yt-lock-form")) return;
        showPasswordForm();
      });

      trigger.addEventListener("click", (e) => {
        e.stopPropagation();
        showPasswordForm();
      });

      form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (input.value.trim() === VIDEO_PASSCODE) {
          setVideoUnlocked(true);
          showToast("Đã mở khóa video bài giảng!");
          render();
        } else {
          errEl.textContent = "Mật khẩu không đúng, vui lòng thử lại!";
          input.value = "";
          input.focus();
        }
      });
    }

    render();
  }

  return {
    DATA,
    VOCAB_LISTS,
    ALL_WORDS_FLAT,
    TOTAL_ACTIVITIES,
    ICONS,
    escapeHtml,
    formatExampleHtml,
    getQueryParam,
    getListByNumber,
    loadCompletedSet,
    saveCompletedSet,
    loadGrammarCompletedSet,
    saveGrammarCompletedSet,
    loadPartCompletedSet,
    savePartCompletedSet,
    makeTempQueueId,
    loadTempPodcastQueue,
    saveTempPodcastQueue,
    isInTempPodcastQueue,
    toggleTempPodcastItem,
    removeTempPodcastItem,
    clearTempPodcastQueue,
    getMenuHref,
    renderCourseSidebar,
    getProgressStats,
    showToast,
    speakText,
    initSharedShell,
    createModalController,
    renderProtectedVideoStage
  };
})();
