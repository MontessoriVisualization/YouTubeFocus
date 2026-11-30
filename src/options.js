(() => {
  "use strict";

  // ——————————————————————————————————————
  //  Weekly chart
  // ——————————————————————————————————————

  const chartEl = document.getElementById("chart");
  const summaryEl = document.getElementById("chartSummary");

  const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  function formatMin(m) {
    if (m < 1) return "0m";
    if (m < 60) return `${Math.round(m)}m`;
    const h = Math.floor(m / 60);
    const r = Math.round(m % 60);
    return r > 0 ? `${h}h ${r}m` : `${h}h`;
  }

  function renderChart(days, limit) {
    chartEl.innerHTML = "";
    const maxMin = Math.max(30, ...days.map((d) => d.minutes), limit || 0);

    let totalMin = 0;
    for (const day of days) {
      totalMin += day.minutes;

      const wrap = document.createElement("div");
      wrap.className = "bar-wrap";

      const valEl = document.createElement("span");
      valEl.className = "bar-value";
      valEl.textContent = formatMin(day.minutes);

      const bar = document.createElement("div");
      bar.className = "bar";
      const pct = Math.max(3, (day.minutes / maxMin) * 100);
      bar.style.height = `${pct}%`;
      if (limit > 0 && day.minutes <= limit) bar.classList.add("under-limit");

      const label = document.createElement("span");
      label.className = "bar-label";
      const dt = new Date(day.date + "T00:00:00");
      label.textContent = DAY_NAMES[dt.getDay()] || day.date.slice(-2);

      wrap.appendChild(valEl);
      wrap.appendChild(bar);
      wrap.appendChild(label);
      chartEl.appendChild(wrap);
    }

    const avg = totalMin / days.length;
    summaryEl.textContent = `Total: ${formatMin(totalMin)} · Avg: ${formatMin(avg)}/day` +
      (limit > 0 ? ` · Daily limit: ${formatMin(limit)}` : "");
  }

  chrome.runtime.sendMessage({ type: "GET_WEEKLY_STATS" }, (resp) => {
    if (chrome.runtime.lastError || !resp) {
      summaryEl.textContent = "Could not load stats.";
      return;
    }
    renderChart(resp.days, resp.limit);
  });

  // ——————————————————————————————————————
  //  Channel blocklist
  // ——————————————————————————————————————

  const channelInput = document.getElementById("channelInput");
  const channelList = document.getElementById("channelList");
  const addChannelBtn = document.getElementById("addChannel");

  function renderTags(listEl, items, storageKey) {
    listEl.innerHTML = "";
    for (const item of items) {
      const li = document.createElement("li");
      li.className = "tag";
      li.innerHTML = `<span>${item}</span><span class="remove">&times;</span>`;
      li.querySelector(".remove").addEventListener("click", () => {
        const updated = items.filter((x) => x !== item);
        chrome.storage.sync.set({ [storageKey]: updated }, () => {
          renderTags(listEl, updated, storageKey);
        });
      });
      listEl.appendChild(li);
    }
  }

  function addToList(inputEl, listEl, storageKey) {
    const val = inputEl.value.trim();
    if (!val) return;
    chrome.storage.sync.get({ [storageKey]: [] }, (data) => {
      const arr = data[storageKey];
      if (!arr.includes(val)) {
        arr.push(val);
        chrome.storage.sync.set({ [storageKey]: arr }, () => {
          renderTags(listEl, arr, storageKey);
          inputEl.value = "";
        });
      }
    });
  }

  addChannelBtn.addEventListener("click", () =>
    addToList(channelInput, channelList, "blockedChannels")
  );
  channelInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") addToList(channelInput, channelList, "blockedChannels");
  });

  // ——————————————————————————————————————
  //  Keyword blocklist
  // ——————————————————————————————————————

  const keywordInput = document.getElementById("keywordInput");
  const keywordList = document.getElementById("keywordList");
  const addKeywordBtn = document.getElementById("addKeyword");

  addKeywordBtn.addEventListener("click", () =>
    addToList(keywordInput, keywordList, "blockedKeywords")
  );
  keywordInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") addToList(keywordInput, keywordList, "blockedKeywords");
  });

  // Load lists
  chrome.storage.sync.get({ blockedChannels: [], blockedKeywords: [] }, (data) => {
    renderTags(channelList, data.blockedChannels, "blockedChannels");
    renderTags(keywordList, data.blockedKeywords, "blockedKeywords");
  });

  // ——————————————————————————————————————
  //  Focus schedule
  // ——————————————————————————————————————

  const scheduleToggle = document.getElementById("focusScheduleEnabled");
  const scheduleFields = document.getElementById("scheduleFields");
  const focusStart = document.getElementById("focusStart");
  const focusEnd = document.getElementById("focusEnd");
  const daysRow = document.getElementById("daysRow");

  let selectedDays = [1, 2, 3, 4, 5];

  function updateScheduleUI(enabled) {
    scheduleFields.classList.toggle("disabled", !enabled);
  }

  function saveSchedule() {
    chrome.storage.sync.set({
      focusScheduleEnabled: scheduleToggle.checked,
      focusScheduleDays: selectedDays,
      focusScheduleStart: focusStart.value,
      focusScheduleEnd: focusEnd.value
    });
  }

  scheduleToggle.addEventListener("change", () => {
    updateScheduleUI(scheduleToggle.checked);
    saveSchedule();
  });

  focusStart.addEventListener("change", saveSchedule);
  focusEnd.addEventListener("change", saveSchedule);

  for (const btn of daysRow.querySelectorAll(".day-btn")) {
    btn.addEventListener("click", () => {
      const day = parseInt(btn.dataset.day, 10);
      btn.classList.toggle("active");
      if (selectedDays.includes(day)) {
        selectedDays = selectedDays.filter((d) => d !== day);
      } else {
        selectedDays.push(day);
        selectedDays.sort();
      }
      saveSchedule();
    });
  }

  // Load schedule
  chrome.storage.sync.get({
    focusScheduleEnabled: false,
    focusScheduleDays: [1, 2, 3, 4, 5],
    focusScheduleStart: "09:00",
    focusScheduleEnd: "17:00"
  }, (data) => {
    scheduleToggle.checked = data.focusScheduleEnabled;
    updateScheduleUI(data.focusScheduleEnabled);
    focusStart.value = data.focusScheduleStart;
    focusEnd.value = data.focusScheduleEnd;
    selectedDays = data.focusScheduleDays;

    for (const btn of daysRow.querySelectorAll(".day-btn")) {
      const day = parseInt(btn.dataset.day, 10);
      btn.classList.toggle("active", selectedDays.includes(day));
    }
  });

  // ——————————————————————————————————————
  //  Export / Import
  // ——————————————————————————————————————

  const exportBtn = document.getElementById("exportBtn");
  const importFile = document.getElementById("importFile");
  const backupStatus = document.getElementById("backupStatus");

  exportBtn.addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "EXPORT_SETTINGS" }, (resp) => {
      if (chrome.runtime.lastError || !resp) {
        backupStatus.textContent = "Export failed.";
        backupStatus.style.color = "#ff3b30";
        return;
      }
      const blob = new Blob([JSON.stringify(resp, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `youtube-focus-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      backupStatus.textContent = "Settings exported.";
      backupStatus.style.color = "#34c759";
    });
  });

  importFile.addEventListener("change", () => {
    const file = importFile.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        chrome.runtime.sendMessage({
          type: "IMPORT_SETTINGS",
          sync: data.sync || {},
          local: data.local || {}
        }, () => {
          backupStatus.textContent = "Settings imported — reload the extension to apply.";
          backupStatus.style.color = "#34c759";
        });
      } catch {
        backupStatus.textContent = "Invalid JSON file.";
        backupStatus.style.color = "#ff3b30";
      }
    };
    reader.readAsText(file);
  });
})();
