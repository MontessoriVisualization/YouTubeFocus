(() => {
  "use strict";

  const DEFAULT_SETTINGS = {
    enabled: true,
    blockRecommendations: true,
    hideRelated: true,
    hidePlaylists: false,
    banShorts: true,
    hideComments: true,
    autoTheater: true,
    grayscaleThumbnails: false,
    redirectHomeToSubs: true,
    hideNotifications: true,
    disableAmbientMode: true
  };

  const KEYS = Object.keys(DEFAULT_SETTINGS);
  const controlsEl = document.getElementById("controls");
  const statusEl = document.getElementById("status");
  const todayTimeEl = document.getElementById("todayTime");
  const dailyLimitInput = document.getElementById("dailyLimit");

  function updateControlsState(enabled) {
    controlsEl.classList.toggle("disabled", !enabled);
  }

  // ——— Watch-time display ———

  function formatTime(minutes) {
    if (minutes < 1) return "0m";
    if (minutes < 60) return `${Math.round(minutes)}m`;
    const h = Math.floor(minutes / 60);
    const m = Math.round(minutes % 60);
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }

  function loadWatchTime() {
    chrome.runtime.sendMessage({ type: "GET_WATCH_TIME" }, (resp) => {
      if (chrome.runtime.lastError || !resp) return;
      todayTimeEl.textContent = formatTime(resp.todayMinutes);
      todayTimeEl.style.color =
        resp.limit > 0 && resp.todayMinutes >= resp.limit ? "#ff3b30" : "";
    });
  }

  function loadDailyLimit() {
    chrome.storage.local.get({ dailyLimitMinutes: 0 }, (data) => {
      const v = data.dailyLimitMinutes;
      dailyLimitInput.value = v > 0 ? v : "";
    });
  }

  dailyLimitInput.addEventListener("change", () => {
    const val = parseInt(dailyLimitInput.value, 10);
    const limit = val > 0 ? val : 0;
    chrome.storage.local.set({ dailyLimitMinutes: limit }, () => {
      statusEl.textContent = limit > 0 ? `Limit set to ${limit}m` : "Limit removed";
      setTimeout(() => {
        statusEl.innerHTML = 'Changes apply immediately · <kbd>Alt+F</kbd> to toggle';
      }, 1500);
    });
  });

  // ——— Settings toggles ———

  function loadSettings() {
    chrome.storage.sync.get(DEFAULT_SETTINGS, (stored) => {
      const settings = { ...DEFAULT_SETTINGS, ...stored };
      for (const key of KEYS) {
        const input = document.getElementById(key);
        if (input) input.checked = Boolean(settings[key]);
      }
      updateControlsState(settings.enabled);
    });
  }

  for (const key of KEYS) {
    const input = document.getElementById(key);
    if (!input) continue;
    input.addEventListener("change", () => {
      const update = { [key]: input.checked };
      if (key === "enabled") updateControlsState(input.checked);
      chrome.storage.sync.set(update, () => {
        statusEl.textContent = "Saved";
        setTimeout(() => {
          statusEl.innerHTML = 'Changes apply immediately · <kbd>Alt+F</kbd> to toggle';
        }, 1200);
      });
    });
  }

  // ——— Options page link ———
  document.getElementById("openOptions").addEventListener("click", (e) => {
    e.preventDefault();
    chrome.runtime.openOptionsPage();
  });

  loadSettings();
  loadDailyLimit();
  loadWatchTime();
})();
