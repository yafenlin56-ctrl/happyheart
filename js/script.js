(function () {
  "use strict";

  const STORAGE_KEYS = {
    emotions: "emotionRecords",
    diary: "diaryEntries",
    quotes: "favoriteQuotes",
    activities: "favoriteActivities",
    quiz: "quizResults",
  };

  const STORAGE_LABELS = {
    emotionRecords: "情緒紀錄",
    diaryEntries: "心情日記",
    favoriteQuotes: "語錄收藏",
    favoriteActivities: "活動收藏",
    quizResults: "測驗結果",
  };

  const blockedStorageKeys = new Set();
  // 語錄以固定識別碼保存，避免收藏內容因文字變動而失效。
  const QUOTES = [
    { id: "affirmation-1", category: "自我肯定", text: "你值得被好好對待，也值得善待自己。" },
    { id: "affirmation-2", category: "自我肯定", text: "即使今天只完成一小步，那也是屬於你的前進。" },
    { id: "affirmation-3", category: "自我肯定", text: "你的感受值得被聽見，不需要先證明它的重要。" },
    { id: "stress-1", category: "面對壓力", text: "把眼前的事情拆小一點，一次照顧一件就好。" },
    { id: "stress-2", category: "面對壓力", text: "暫停一下不是落後，而是讓自己重新呼吸。" },
    { id: "stress-3", category: "面對壓力", text: "你可以先放下不急著完成的事，留一點空間給自己。" },
    { id: "setback-1", category: "面對挫折", text: "一次不順利，不會定義你全部的努力。" },
    { id: "setback-2", category: "面對挫折", text: "重新開始不必很盛大，願意再試一次就很好。" },
    { id: "setback-3", category: "面對挫折", text: "走得慢一點，也仍然是在自己的路上。" },
    { id: "letting-go-1", category: "學會放下", text: "有些答案可以晚一點再找，現在先照顧好自己。" },
    { id: "letting-go-2", category: "學會放下", text: "不是每件事都需要由你一個人扛起來。" },
    { id: "letting-go-3", category: "學會放下", text: "放下暫時做不到的事，也是在為自己保留力氣。" },
    { id: "gentle-1", category: "溫柔鼓勵", text: "允許自己慢慢來，也是一種勇敢。" },
    { id: "gentle-2", category: "溫柔鼓勵", text: "今天的你，已經用自己的方式努力了。" },
    { id: "gentle-3", category: "溫柔鼓勵", text: "不必一次走完全程，願意停下來就是很好的開始。" },
  ];

  const QUOTE_BY_ID = new Map(QUOTES.map((quote) => [quote.id, quote]));
  const QUOTE_CATEGORIES = {
    "self-affirmation": "自我肯定",
    stress: "面對壓力",
    setback: "面對挫折",
    "letting-go": "學會放下",
    "gentle-encouragement": "溫柔鼓勵",
  };

  function setMessage(element, message, type) {
    if (!element) {
      return;
    }

    element.textContent = message;
    element.classList.remove("form-error", "form-success");
    if (type === "error") {
      element.classList.add("form-error");
    } else if (type === "success") {
      element.classList.add("form-success");
    }
  }

  function isPlainRecord(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  // 所有持久資料都經過同一入口讀取，並驗證 JSON 外層及每筆資料。
  function readArray(key, isValidItem, statusElement) {
    if (blockedStorageKeys.has(key)) {
      return [];
    }

    try {
      const serialized = window.localStorage.getItem(key);
      if (serialized === null) {
        return [];
      }

      const parsed = JSON.parse(serialized);
      if (!Array.isArray(parsed)) {
        throw new TypeError("儲存內容不是清單格式。");
      }

      const validItems = parsed.filter(isValidItem);
      if (validItems.length !== parsed.length) {
        setMessage(
          statusElement,
          `${STORAGE_LABELS[key]}中有格式不正確的項目，已略過無效資料。`,
          "error",
        );
      }
      return validItems;
    } catch (error) {
      blockedStorageKeys.add(key);
      console.error(`讀取${STORAGE_LABELS[key]}失敗：`, error);
      setMessage(
        statusElement,
        `無法讀取${STORAGE_LABELS[key]}。資料未被清除，請檢查瀏覽器儲存設定。`,
        "error",
      );
      return [];
    }
  }

  // 寫入前再次驗證，失敗時保留畫面現有資料並回報使用者。
  function writeArray(key, values, isValidItem, statusElement) {
    if (blockedStorageKeys.has(key)) {
      setMessage(
        statusElement,
        `${STORAGE_LABELS[key]}目前無法安全讀寫；請先檢查或清除該項損毀的瀏覽器資料。`,
        "error",
      );
      return false;
    }

    if (!Array.isArray(values) || !values.every(isValidItem)) {
      setMessage(statusElement, `資料格式不正確，未儲存${STORAGE_LABELS[key]}。`, "error");
      return false;
    }

    try {
      window.localStorage.setItem(key, JSON.stringify(values));
      return true;
    } catch (error) {
      console.error(`儲存${STORAGE_LABELS[key]}失敗：`, error);
      setMessage(
        statusElement,
        `儲存${STORAGE_LABELS[key]}失敗，資料尚未保存。請確認瀏覽器儲存空間或權限。`,
        "error",
      );
      return false;
    }
  }

  function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  // 使用本機日期字串，避免 UTC 時區讓日期欄位偏移一天。
  function localDateString(date) {
    const timezoneOffset = date.getTimezoneOffset() * 60 * 1000;
    return new Date(date.getTime() - timezoneOffset).toISOString().slice(0, 10);
  }

  function formatDateTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return value;
    }
    return new Intl.DateTimeFormat("zh-TW", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  }

  function isEmotionRecord(value) {
    return (
      isPlainRecord(value) &&
      typeof value.id === "string" &&
      typeof value.recordedAt === "string" &&
      typeof value.date === "string" &&
      typeof value.emotion === "string" &&
      Number.isInteger(value.level) &&
      value.level >= 1 &&
      value.level <= 5
    );
  }

  function isDiaryEntry(value) {
    return (
      isPlainRecord(value) &&
      typeof value.id === "string" &&
      typeof value.date === "string" &&
      typeof value.title === "string" &&
      typeof value.content === "string" &&
      typeof value.createdAt === "string" &&
      typeof value.updatedAt === "string"
    );
  }

  function isQuoteId(value) {
    return typeof value === "string" && QUOTE_BY_ID.has(value);
  }

  function isActivityId(value, activityIds) {
    return typeof value === "string" && activityIds.has(value);
  }

  function isQuizResult(value) {
    return (
      isPlainRecord(value) &&
      typeof value.id === "string" &&
      typeof value.date === "string" &&
      ["陽光樂觀型", "溫柔敏感型", "壓力疲憊型", "需要休息型"].includes(value.type)
    );
  }

  // 建立 DOM 節點並以 textContent 呈現文字，避免把日記內容當成 HTML。
  function createTextElement(tagName, className, text) {
    const element = document.createElement(tagName);
    if (className) {
      element.className = className;
    }
    element.textContent = text;
    return element;
  }

  function createButton(label, className) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    if (className) {
      button.className = className;
    }
    return button;
  }

  // 首頁每次載入時，從共用語錄資料中抽取一則展示。
  function initHomeQuote() {
    const quoteText = document.querySelector(".daily-quote blockquote p");
    if (!quoteText) {
      return;
    }

    const quote = QUOTES[Math.floor(Math.random() * QUOTES.length)];
    quoteText.textContent = quote.text;
  }

  // 情緒紀錄使用固定欄位儲存，並在載入時重新繪製歷史清單。
  function initEmotionTracker() {
    const form = document.getElementById("emotion-form");
    const historyList = document.getElementById("emotion-history-list");
    const resultMessage = document.getElementById("emotion-result-message");
    if (!form || !historyList || !resultMessage) {
      return;
    }

    const dateInput = form.querySelector('[name="date"]');
    const levelInput = form.querySelector('[name="level"]');
    const emotionInputs = form.querySelectorAll('[name="emotion"]');
    let records = readArray(STORAGE_KEYS.emotions, isEmotionRecord, resultMessage);

    if (dateInput && !dateInput.value) {
      dateInput.value = localDateString(new Date());
    }

    function renderHistory() {
      historyList.replaceChildren();
      const orderedRecords = records.slice().sort((first, second) =>
        second.recordedAt.localeCompare(first.recordedAt),
      );

      if (orderedRecords.length === 0) {
        historyList.append(
          createTextElement("li", "empty-state", "目前還沒有情緒紀錄。選擇心情並儲存後，紀錄會出現在這裡。"),
        );
        return;
      }

      orderedRecords.forEach((record) => {
        const item = document.createElement("li");
        item.className = "diary-entry-placeholder";
        const recordedAt = document.createElement("time");
        recordedAt.dateTime = record.recordedAt;
        recordedAt.textContent = formatDateTime(record.recordedAt);
        item.append(
          createTextElement("strong", "", `${record.emotion}｜程度 ${record.level}/5`),
          document.createElement("br"),
          recordedAt,
          document.createElement("br"),
          createTextElement("span", "", `紀錄日期：${record.date}`),
        );
        historyList.append(item);
      });
    }

    renderHistory();

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const selectedEmotion = form.querySelector('[name="emotion"]:checked');
      const level = Number(levelInput.value);
      const date = dateInput.value;

      if (!selectedEmotion || !Number.isInteger(level) || level < 1 || level > 5 || !date) {
        setMessage(resultMessage, "請選擇情緒、程度及紀錄日期後再儲存。", "error");
        return;
      }

      const record = {
        id: createId(),
        recordedAt: new Date().toISOString(),
        date,
        emotion: selectedEmotion.value,
        level,
      };
      const nextRecords = records.concat(record);
      if (!writeArray(STORAGE_KEYS.emotions, nextRecords, isEmotionRecord, resultMessage)) {
        return;
      }

      records = nextRecords;
      renderHistory();
      setMessage(
        resultMessage,
        `已記錄：${record.emotion}，程度 ${record.level}/5（${record.date}）。`,
        "success",
      );
    });
  }

  // 日記清單由安全建立的 DOM 節點組成；編輯與刪除採事件委派。
  function initDiary() {
    const form = document.getElementById("diary-form");
    const list = document.getElementById("diary-list");
    const status = document.getElementById("diary-form-status");
    if (!form || !list || !status) {
      return;
    }

    const dateInput = form.querySelector('[name="date"]');
    const titleInput = form.querySelector('[name="title"]');
    const contentInput = form.querySelector('[name="content"]');
    const saveButton = form.querySelector('button[type="submit"]');
    let entries = readArray(STORAGE_KEYS.diary, isDiaryEntry, status);

    if (dateInput && !dateInput.value) {
      dateInput.value = localDateString(new Date());
    }

    function clearEditingState() {
      delete form.dataset.editingId;
      if (saveButton) {
        saveButton.textContent = "儲存日記";
      }
    }

    function resetEditor() {
      form.reset();
      clearEditingState();
      if (dateInput) {
        dateInput.value = localDateString(new Date());
      }
    }

    function renderEntries() {
      list.replaceChildren();
      const orderedEntries = entries.slice().sort((first, second) => {
        const dateOrder = second.date.localeCompare(first.date);
        return dateOrder || second.updatedAt.localeCompare(first.updatedAt);
      });

      if (orderedEntries.length === 0) {
        list.append(createTextElement("li", "diary-entry-placeholder", "目前沒有日記，寫下第一篇後會顯示在這裡。"));
        return;
      }

      orderedEntries.forEach((entry) => {
        const item = document.createElement("li");
        item.className = "diary-entry-placeholder";
        item.dataset.diaryId = entry.id;
        const title = createTextElement("h3", "", entry.title);
        const date = createTextElement("time", "", entry.date);
        date.dateTime = entry.date;
        const content = document.createElement("p");
        content.className = "diary-entry-content";
        entry.content.split(/\r?\n/).forEach((line, index) => {
          if (index > 0) {
            content.append(document.createElement("br"));
          }
          content.append(document.createTextNode(line));
        });

        const actions = document.createElement("div");
        actions.className = "diary-entry-actions";
        actions.setAttribute("role", "group");
        actions.setAttribute("aria-label", `日記「${entry.title}」的操作`);
        const editButton = createButton("修改日記");
        editButton.dataset.diaryAction = "edit";
        editButton.dataset.diaryId = entry.id;
        const deleteButton = createButton("刪除日記");
        deleteButton.dataset.diaryAction = "delete";
        deleteButton.dataset.diaryId = entry.id;
        actions.append(editButton, deleteButton);
        item.append(title, date, content, actions);
        list.append(item);
      });
    }

    renderEntries();

    form.addEventListener("reset", () => {
      clearEditingState();
      window.setTimeout(() => {
        if (dateInput) {
          dateInput.value = localDateString(new Date());
        }
      }, 0);
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const date = dateInput.value.trim();
      const title = titleInput.value.trim();
      const content = contentInput.value.trim();

      if (!date || !title || !content) {
        setMessage(status, "日期、標題與日記內容都必須填寫；標題和內容不可只有空白。", "error");
        return;
      }

      const now = new Date().toISOString();
      const editingId = form.dataset.editingId;
      let nextEntries;
      let successMessage;

      if (editingId) {
        const existingEntry = entries.find((entry) => entry.id === editingId);
        if (!existingEntry) {
          clearEditingState();
          setMessage(status, "找不到要修改的日記，請重新選擇。", "error");
          return;
        }

        nextEntries = entries.map((entry) =>
          entry.id === editingId
            ? { ...entry, date, title, content, updatedAt: now }
            : entry,
        );
        successMessage = "日記已修改並儲存。";
      } else {
        nextEntries = entries.concat({
          id: createId(),
          date,
          title,
          content,
          createdAt: now,
          updatedAt: now,
        });
        successMessage = "日記已新增並儲存。";
      }

      if (!writeArray(STORAGE_KEYS.diary, nextEntries, isDiaryEntry, status)) {
        return;
      }

      entries = nextEntries;
      renderEntries();
      resetEditor();
      setMessage(status, successMessage, "success");
    });

    list.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const button = target ? target.closest("button[data-diary-action]") : null;
      if (!button) {
        return;
      }

      const entry = entries.find((item) => item.id === button.dataset.diaryId);
      if (!entry) {
        setMessage(status, "找不到這篇日記，請重新整理清單後再試。", "error");
        return;
      }

      if (button.dataset.diaryAction === "edit") {
        dateInput.value = entry.date;
        titleInput.value = entry.title;
        contentInput.value = entry.content;
        form.dataset.editingId = entry.id;
        saveButton.textContent = "更新日記";
        setMessage(status, `正在修改「${entry.title}」。修改完成後請按更新日記。`);
        titleInput.focus();
        return;
      }

      if (button.dataset.diaryAction === "delete") {
        const confirmed = window.confirm(`確定要刪除日記「${entry.title}」嗎？此操作無法復原。`);
        if (!confirmed) {
          return;
        }

        const nextEntries = entries.filter((item) => item.id !== entry.id);
        if (!writeArray(STORAGE_KEYS.diary, nextEntries, isDiaryEntry, status)) {
          return;
        }

        entries = nextEntries;
        if (form.dataset.editingId === entry.id) {
          resetEditor();
        }
        renderEntries();
        setMessage(status, "日記已刪除。", "success");
      }
    });
  }

  // 以單一狀態與單一計時器管理練習，避免重複點擊建立多個計時器。
  function initRelaxPractice() {
    const breathingArea = document.getElementById("breathing-animation");
    const prompt = document.getElementById("breathing-prompt");
    const phaseText = document.getElementById("breathing-phase-text");
    const timerDisplay = document.getElementById("relax-timer");
    const completionMessage = document.getElementById("relax-completion-message");
    const startButton = document.getElementById("relax-start");
    const pauseButton = document.getElementById("relax-pause");
    const restartButton = document.getElementById("relax-restart");

    if (
      !breathingArea ||
      !prompt ||
      !phaseText ||
      !timerDisplay ||
      !completionMessage ||
      !startButton ||
      !pauseButton ||
      !restartButton
    ) {
      return;
    }

    const totalSeconds = 60;
    const phaseCycle = [
      { label: "吸氣", seconds: 4, prompt: "慢慢吸氣，感受身體自然起伏。" },
      { label: "停留", seconds: 2, prompt: "停留片刻，不需要勉強憋氣。" },
      { label: "吐氣", seconds: 4, prompt: "慢慢吐氣，讓肩膀放鬆一些。" },
      { label: "停留", seconds: 2, prompt: "回到自然呼吸，準備下一輪。" },
    ];
    let state = "idle";
    let remainingSeconds = totalSeconds;
    let elapsedSeconds = 0;
    let timerId = null;

    function updateTimer() {
      const minutes = Math.floor(remainingSeconds / 60);
      const seconds = remainingSeconds % 60;
      timerDisplay.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
      timerDisplay.dateTime = `PT${remainingSeconds}S`;
    }

    function getPhase(secondsElapsed) {
      const cycleLength = phaseCycle.reduce((sum, phase) => sum + phase.seconds, 0);
      let secondsIntoCycle = secondsElapsed % cycleLength;
      for (const phase of phaseCycle) {
        if (secondsIntoCycle < phase.seconds) {
          return phase;
        }
        secondsIntoCycle -= phase.seconds;
      }
      return phaseCycle[0];
    }

    function updatePhase() {
      const phase = getPhase(elapsedSeconds);
      phaseText.textContent = phase.label;
      prompt.textContent = phase.prompt;
    }

    function setBreathingAnimation(shouldPlay, rewind) {
      if (typeof breathingArea.getAnimations !== "function") {
        console.error("目前瀏覽器不支援呼吸動畫控制。");
        setMessage(completionMessage, "目前瀏覽器無法控制動畫；計時功能仍可使用。", "error");
        return;
      }

      // 呼吸圓形是 CSS 偽元素，透過 Web Animations API 暫停或恢復既有動畫。
      const animations = breathingArea
        .getAnimations({ subtree: true })
        .filter((animation) => animation.effect && animation.effect.pseudoElement === "::before");
      if (animations.length === 0) {
        console.error("找不到放鬆室的 CSS 呼吸動畫。");
        setMessage(completionMessage, "找不到呼吸動畫；請確認共用 CSS 已載入。", "error");
        return;
      }

      animations.forEach((animation) => {
        if (rewind) {
          animation.cancel();
          animation.play();
          animation.pause();
          animation.currentTime = 0;
        } else if (shouldPlay) {
          animation.play();
        } else {
          animation.pause();
        }
      });
    }

    function updateControls() {
      startButton.disabled = state === "running";
      pauseButton.disabled = state !== "running";
    }

    function clearTimer() {
      if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
      }
    }

    function tick() {
      if (state !== "running") {
        return;
      }

      remainingSeconds = Math.max(0, remainingSeconds - 1);
      elapsedSeconds += 1;
      updateTimer();

      if (remainingSeconds === 0) {
        clearTimer();
        state = "completed";
        setBreathingAnimation(false, false);
        phaseText.textContent = "完成";
        prompt.textContent = "練習完成，回到自然呼吸，依自己的步調休息。";
        setMessage(completionMessage, "這一段呼吸練習已完成，謝謝你留時間照顧自己。", "success");
        updateControls();
        return;
      }

      updatePhase();
    }

    function startPractice() {
      if (state === "running") {
        return;
      }
      if (state === "completed") {
        resetPractice();
      }

      state = "running";
      setBreathingAnimation(true, false);
      updatePhase();
      setMessage(completionMessage, "練習進行中；任何時候都可以暫停或停止。");
      updateControls();
      timerId = window.setInterval(tick, 1000);
    }

    function pausePractice() {
      if (state !== "running") {
        return;
      }

      clearTimer();
      state = "paused";
      setBreathingAnimation(false, false);
      phaseText.textContent = "已暫停";
      prompt.textContent = "練習已暫停，準備好時可以繼續。";
      setMessage(completionMessage, "練習已暫停，計時與呼吸動畫都已停止。");
      updateControls();
    }

    function resetPractice() {
      clearTimer();
      state = "idle";
      remainingSeconds = totalSeconds;
      elapsedSeconds = 0;
      updateTimer();
      phaseText.textContent = "等待開始";
      prompt.textContent = "準備好時，按下開始練習。";
      setBreathingAnimation(false, true);
      setMessage(completionMessage, "練習已重新開始，準備好時再按開始。");
      updateControls();
    }

    startButton.addEventListener("click", startPractice);
    pauseButton.addEventListener("click", pausePractice);
    restartButton.addEventListener("click", resetPractice);
    window.addEventListener(
      "pagehide",
      () => {
        clearTimer();
        if (state === "running") {
          state = "paused";
          setBreathingAnimation(false, false);
          updateControls();
        }
      },
    );

    updateTimer();
    setBreathingAnimation(false, true);
    updateControls();
  }

  // 語錄分類、收藏與清單只使用固定語錄資料及識別碼。
  function initQuotes() {
    const featuredQuote = document.getElementById("current-quote");
    const randomButton = document.getElementById("random-quote");
    const favoriteButton = document.getElementById("save-quote");
    const copyButton = document.getElementById("copy-quote");
    const categorySelect = document.getElementById("quote-category");
    const quoteList = document.getElementById("quote-list");
    const savedList = document.getElementById("saved-quote-list");
    const status = document.getElementById("quote-status");

    if (
      !featuredQuote ||
      !randomButton ||
      !favoriteButton ||
      !copyButton ||
      !categorySelect ||
      !quoteList ||
      !savedList ||
      !status
    ) {
      return;
    }

    const quoteText = featuredQuote.querySelector("blockquote p");
    const quoteCategory = featuredQuote.querySelector(".quote-category");
    let currentQuote = QUOTES[0];
    let favoriteIds = readArray(STORAGE_KEYS.quotes, isQuoteId, status);

    function selectedCategory() {
      return QUOTE_CATEGORIES[categorySelect.value] || "";
    }

    function getFilteredQuotes() {
      const category = selectedCategory();
      return category ? QUOTES.filter((quote) => quote.category === category) : QUOTES;
    }

    function updateFeaturedQuote(quote) {
      currentQuote = quote;
      quoteText.textContent = quote.text;
      quoteCategory.textContent = `分類：${quote.category}`;
      const isFavorite = favoriteIds.includes(quote.id);
      favoriteButton.textContent = isFavorite ? "取消收藏" : "收藏這則語錄";
      favoriteButton.setAttribute("aria-pressed", String(isFavorite));
    }

    function renderQuoteCards() {
      quoteList.replaceChildren();
      getFilteredQuotes().forEach((quote) => {
        const item = document.createElement("li");
        item.className = "quote-card";
        item.append(
          createTextElement("p", "", quote.text),
          createTextElement("p", "quote-category", `分類：${quote.category}`),
        );
        const chooseButton = createButton("顯示這則語錄");
        chooseButton.dataset.quoteId = quote.id;
        item.append(chooseButton);
        quoteList.append(item);
      });
    }

    function renderFavorites() {
      savedList.replaceChildren();
      const savedQuotes = favoriteIds
        .map((id) => QUOTE_BY_ID.get(id))
        .filter(Boolean);

      if (savedQuotes.length === 0) {
        savedList.append(createTextElement("li", "empty-state", "尚未收藏語錄。"));
        return;
      }

      savedQuotes.forEach((quote) => {
        const item = document.createElement("li");
        item.className = "quote-card";
        item.append(
          createTextElement("p", "", quote.text),
          createTextElement("p", "quote-category", `分類：${quote.category}`),
        );
        const removeButton = createButton("取消收藏");
        removeButton.dataset.removeQuoteId = quote.id;
        item.append(removeButton);
        savedList.append(item);
      });
    }

    function persistFavorites(nextFavorites) {
      if (!writeArray(STORAGE_KEYS.quotes, nextFavorites, isQuoteId, status)) {
        return false;
      }
      favoriteIds = nextFavorites;
      updateFeaturedQuote(currentQuote);
      renderFavorites();
      return true;
    }

    randomButton.addEventListener("click", () => {
      const availableQuotes = getFilteredQuotes();
      const alternatives = availableQuotes.filter((quote) => quote.id !== currentQuote.id);
      const choices = alternatives.length > 0 ? alternatives : availableQuotes;
      const quote = choices[Math.floor(Math.random() * choices.length)];
      updateFeaturedQuote(quote);
      setMessage(status, `已抽取一則「${quote.category}」語錄。`, "success");
    });

    favoriteButton.addEventListener("click", () => {
      const nextFavorites = favoriteIds.includes(currentQuote.id)
        ? favoriteIds.filter((id) => id !== currentQuote.id)
        : favoriteIds.concat(currentQuote.id);
      if (persistFavorites(nextFavorites)) {
        const saved = favoriteIds.includes(currentQuote.id);
        setMessage(status, saved ? "語錄已加入收藏。" : "已取消收藏這則語錄。", "success");
      }
    });

    categorySelect.addEventListener("change", () => {
      const availableQuotes = getFilteredQuotes();
      if (!availableQuotes.some((quote) => quote.id === currentQuote.id)) {
        updateFeaturedQuote(availableQuotes[0]);
      }
      renderQuoteCards();
      setMessage(status, `目前顯示 ${availableQuotes.length} 則語錄。`);
    });

    quoteList.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const button = target ? target.closest("button[data-quote-id]") : null;
      const quote = button ? QUOTE_BY_ID.get(button.dataset.quoteId) : null;
      if (quote) {
        updateFeaturedQuote(quote);
        setMessage(status, `已顯示「${quote.category}」語錄。`);
      }
    });

    savedList.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const button = target ? target.closest("button[data-remove-quote-id]") : null;
      if (!button) {
        return;
      }
      const quoteId = button.dataset.removeQuoteId;
      if (persistFavorites(favoriteIds.filter((id) => id !== quoteId))) {
        setMessage(status, "已取消收藏這則語錄。", "success");
      }
    });

    copyButton.addEventListener("click", async () => {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(currentQuote.text);
          setMessage(status, "語錄已複製，可以貼到想分享的地方。", "success");
          return;
        }
        throw new Error("目前環境無法使用 Clipboard API。");
      } catch (error) {
        console.error("複製語錄失敗：", error);
        setMessage(status, "無法自動複製，請手動選取上方語錄文字後複製。", "error");
      }
    });

    updateFeaturedQuote(currentQuote);
    renderQuoteCards();
    renderFavorites();
  }

  // 分類篩選以文章 ID 對應導覽連結，收藏狀態另存於本機。
  function initActivities() {
    const categoryNav = document.querySelector(".activity-category-nav");
    const activityList = document.querySelector(".activity-list");
    const status = document.getElementById("activity-status");
    if (!categoryNav || !activityList || !status) {
      return;
    }

    const cards = Array.from(activityList.querySelectorAll(".activity-card"));
    const activityIds = new Set(cards.map((card) => card.id).filter(Boolean));
    let favoriteIds = readArray(
      STORAGE_KEYS.activities,
      (value) => isActivityId(value, activityIds),
      status,
    );

    function updateFavoriteButtons() {
      cards.forEach((card) => {
        const button = card.querySelector("button");
        const title = card.querySelector("h3");
        if (!button || !title) {
          return;
        }

        const isFavorite = favoriteIds.includes(card.id);
        button.textContent = isFavorite ? "取消收藏" : "收藏活動";
        button.setAttribute("aria-pressed", String(isFavorite));
        button.setAttribute(
          "aria-label",
          `${isFavorite ? "取消收藏活動" : "收藏活動"}：${title.textContent}`,
        );
      });
    }

    categoryNav.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const link = target ? target.closest("a") : null;
      if (!link || !categoryNav.contains(link)) {
        return;
      }

      const filter = link.dataset.activityFilter === "all"
        ? "all"
        : decodeURIComponent(link.hash.slice(1));
      if (filter !== "all" && !activityIds.has(filter)) {
        return;
      }

      event.preventDefault();
      let visibleCount = 0;
      cards.forEach((card) => {
        const visible = filter === "all" || card.id === filter;
        card.hidden = !visible;
        if (visible) {
          visibleCount += 1;
        }
      });
      categoryNav.querySelectorAll("a").forEach((categoryLink) => {
        categoryLink.removeAttribute("aria-current");
      });
      link.setAttribute("aria-current", "true");
      setMessage(
        status,
        filter === "all"
          ? `已顯示全部 ${visibleCount} 項活動。`
          : `已篩選活動：${link.textContent.trim()}。`,
      );
    });

    activityList.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const button = target ? target.closest(".activity-card button") : null;
      const card = button ? button.closest(".activity-card") : null;
      if (!button || !card || !activityIds.has(card.id)) {
        return;
      }

      const nextFavorites = favoriteIds.includes(card.id)
        ? favoriteIds.filter((id) => id !== card.id)
        : favoriteIds.concat(card.id);
      if (!writeArray(STORAGE_KEYS.activities, nextFavorites, (value) => isActivityId(value, activityIds), status)) {
        return;
      }

      favoriteIds = nextFavorites;
      updateFavoriteButtons();
      const title = card.querySelector("h3").textContent;
      setMessage(
        status,
        favoriteIds.includes(card.id) ? `已收藏「${title}」。` : `已取消收藏「${title}」。`,
        "success",
      );
    });

    updateFavoriteButtons();
  }

  // 第一題提供主要傾向分數，第二題的選擇作為少量加分。
  function initMoodQuiz() {
    const form = document.getElementById("mood-quiz-form");
    const questions = [
      document.getElementById("question-one"),
      document.getElementById("question-two"),
    ];
    const progress = document.getElementById("quiz-progress");
    const progressLabel = document.getElementById("quiz-progress-label");
    const previousButton = document.getElementById("quiz-previous");
    const nextButton = document.getElementById("quiz-next");
    const resultButton = document.getElementById("quiz-submit");
    const resultMessage = document.getElementById("quiz-result-message");
    const suggestionMessage = document.getElementById("quiz-suggestion-message");
    const restartButton = document.getElementById("quiz-restart");
    const saveButton = document.getElementById("quiz-save-result");
    const saveStatus = document.getElementById("quiz-save-status");

    if (
      !form ||
      questions.some((question) => !question) ||
      !progress ||
      !progressLabel ||
      !previousButton ||
      !nextButton ||
      !resultButton ||
      !resultMessage ||
      !suggestionMessage ||
      !restartButton ||
      !saveButton ||
      !saveStatus
    ) {
      return;
    }

    const categoryDetails = {
      optimistic: {
        type: "陽光樂觀型",
        advice: "保留讓你感到有力量的小事，也記得在忙碌中安排休息。",
      },
      sensitive: {
        type: "溫柔敏感型",
        advice: "給自己安靜整理感受的空間，也可以找信任的人陪你聊聊。",
      },
      stressed: {
        type: "壓力疲憊型",
        advice: "試著把事情拆成較小步驟，先處理眼前最重要的一件。",
      },
      rest: {
        type: "需要休息型",
        advice: "允許自己稍作停下，選一件不費力的自我照顧小事。",
      },
    };
    const categoryOrder = ["optimistic", "sensitive", "stressed", "rest"];
    const primaryCategory = {
      positive: "optimistic",
      sensitive: "sensitive",
      stressed: "stressed",
      rest: "rest",
    };
    let currentIndex = 0;
    let currentResult = null;
    let savedResults = readArray(STORAGE_KEYS.quiz, isQuizResult, saveStatus);
    const storageNotice = saveStatus.textContent;

    function showQuestion(index) {
      currentIndex = Math.max(0, Math.min(index, questions.length - 1));
      questions.forEach((question, questionIndex) => {
        question.hidden = questionIndex !== currentIndex;
      });
      progress.value = currentIndex + 1;
      progressLabel.textContent = `作答進度：第 ${currentIndex + 1} 題，共 ${questions.length} 題`;
      previousButton.disabled = currentIndex === 0;
      nextButton.hidden = currentIndex === questions.length - 1;
      resultButton.hidden = currentIndex !== questions.length - 1;
    }

    function hasAnswer(index) {
      if (index === 0) {
        return Boolean(form.querySelector('input[name="question-one"]:checked'));
      }
      return true;
    }

    function moveToNextQuestion() {
      if (!hasAnswer(currentIndex)) {
        setMessage(resultMessage, "請先回答本題，再繼續測驗。", "error");
        const firstChoice = questions[currentIndex].querySelector('input[type="radio"]');
        if (firstChoice) {
          firstChoice.focus();
        }
        return;
      }

      setMessage(resultMessage, "完成所有題目後即可查看自我探索結果。");
      showQuestion(currentIndex + 1);
    }

    function calculateResult() {
      const primaryAnswer = form.querySelector('input[name="question-one"]:checked');
      if (!primaryAnswer) {
        showQuestion(0);
        setMessage(resultMessage, "請先回答第一題，再查看結果。", "error");
        return null;
      }

      const scores = {
        optimistic: 0,
        sensitive: 0,
        stressed: 0,
        rest: 0,
      };
      const primary = primaryCategory[primaryAnswer.value];
      scores[primary] += 2;

      form.querySelectorAll('input[name="question-two"]:checked').forEach((answer) => {
        if (answer.value === "talk") {
          scores.sensitive += 1;
        } else if (answer.value === "quiet" || answer.value === "unsure") {
          scores.rest += 1;
        } else if (answer.value === "movement") {
          scores.optimistic += 1;
        }
      });

      const highestScore = Math.max(...Object.values(scores));
      const tiedCategories = categoryOrder.filter((category) => scores[category] === highestScore);
      // 分數相同時優先採用第一題的答案；其餘情況使用固定順序決定結果。
      const winner = tiedCategories.includes(primary) ? primary : tiedCategories[0];
      return categoryDetails[winner];
    }

    function displayResult() {
      const result = calculateResult();
      if (!result) {
        return;
      }

      currentResult = result;
      setMessage(resultMessage, `你的自我探索結果：${result.type}。這是一般心情整理參考，不是診斷。`, "success");
      setMessage(suggestionMessage, result.advice);
      saveButton.disabled = false;
      setMessage(saveStatus, storageNotice || "測驗結果不會自動保存；需要保存時請按下方按鈕。");
    }

    previousButton.addEventListener("click", () => showQuestion(currentIndex - 1));
    nextButton.addEventListener("click", moveToNextQuestion);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (currentIndex < questions.length - 1) {
        moveToNextQuestion();
        return;
      }
      displayResult();
    });

    restartButton.addEventListener("click", () => {
      form.reset();
      currentResult = null;
      saveButton.disabled = true;
      showQuestion(0);
      setMessage(resultMessage, "完成作答後，這裡會顯示自我探索結果。");
      setMessage(suggestionMessage, "結果與一般自我照顧建議將顯示於此，請挑選適合自己的方式。");
      setMessage(saveStatus, storageNotice || "測驗結果不會自動保存。");
    });

    saveButton.addEventListener("click", () => {
      if (!currentResult) {
        setMessage(saveStatus, "請先完成測驗，再選擇保存結果。", "error");
        return;
      }

      const nextResults = savedResults.concat({
        id: createId(),
        date: new Date().toISOString(),
        type: currentResult.type,
      });
      if (!writeArray(STORAGE_KEYS.quiz, nextResults, isQuizResult, saveStatus)) {
        return;
      }

      savedResults = nextResults;
      setMessage(saveStatus, `本次結果已保存在此瀏覽器。目前共保存 ${savedResults.length} 筆。`, "success");
    });

    showQuestion(0);
    setMessage(
      saveStatus,
      storageNotice && storageNotice !== "測驗結果不會自動保存。"
        ? storageNotice
        : `測驗結果不會自動保存；目前保存 ${savedResults.length} 筆。`,
    );
  }

  // 表單只驗證欄位；沒有後端，因此不會將留言傳送到外部服務。
  function initContactForm() {
    const form = document.getElementById("contact-form");
    const status = document.getElementById("contact-form-status");
    if (!form || !status) {
      return;
    }

    const fields = Array.from(form.querySelectorAll("input, textarea"));
    const labelsByField = new Map(
      fields.map((field) => [
        field,
        field.labels && field.labels.length > 0 ? field.labels[0].textContent.trim() : field.name,
      ]),
    );

    fields.forEach((field) => {
      field.addEventListener("input", () => {
        field.removeAttribute("aria-invalid");
      });
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const invalidFields = [];

      fields.forEach((field) => {
        field.value = field.value.trim();
        const isEmpty = field.required && field.value.length === 0;
        const isInvalidEmail = field.type === "email" && !field.validity.valid;
        if (isEmpty || isInvalidEmail) {
          field.setAttribute("aria-invalid", "true");
          invalidFields.push(field);
        } else {
          field.removeAttribute("aria-invalid");
        }
      });

      if (invalidFields.length > 0) {
        const invalidNames = invalidFields.map((field) => labelsByField.get(field));
        const hasEmailError = invalidFields.some((field) => field.type === "email");
        const message = hasEmailError
          ? "請填寫所有欄位，並確認電子郵件格式正確。"
          : `請填寫必填欄位：${invalidNames.join("、")}。`;
        setMessage(status, message, "error");
        invalidFields[0].focus();
        return;
      }

      setMessage(
        status,
        "欄位檢查完成；此網站尚未連接寄送服務，訊息沒有傳送給任何人。",
        "success",
      );
    });
  }

  initHomeQuote();
  initEmotionTracker();
  initDiary();
  initRelaxPractice();
  initQuotes();
  initActivities();
  initMoodQuiz();
  initContactForm();
})();
