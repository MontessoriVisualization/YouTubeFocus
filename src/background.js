/*
 * YouTube Focus Mode — Service Worker (MV3 Background)  v3.0.0
 *
 * Responsibilities:
 *  1. Watch-time tracking per calendar day (heartbeat from content script).
 *  2. Weekly history: stores per-day totals for the last 14 days.
 *  3. Daily-limit enforcement (badge + banner warning).
 *  4. Alt+F keyboard shortcut: toggles master `enabled` flag.
 *  5. Scheduled Focus Hours: auto-enable/disable based on day-of-week + time range.
 *  6. Daily reset alarm.
 *  7. Settings export/import via messaging.
 */

(() => {
  "use strict";

  // ——————————————————————————————————————
  //  Helpers
  // ——————————————————————————————————————

  const todayKey = () => {
    const d = new Date();
    return `wt_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  const dateKeyFor = (daysAgo) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return `wt_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  // ——————————————————————————————————————
  //  Scheduled Focus Hours
  // ——————————————————————————————————————

  function checkScheduledFocus() {
    chrome.storage.sync.get({
      focusScheduleEnabled: false,
      focusScheduleDays: [1, 2, 3, 4, 5], // Mon-Fri
      focusScheduleStart: "09:00",
      focusScheduleEnd: "17:00"
    }, (data) => {
      if (!data.focusScheduleEnabled) return;

      const now = new Date();
      const day = now.getDay(); // 0=Sun
      if (!data.focusScheduleDays.includes(day)) return;

      const [sh, sm] = data.focusScheduleStart.split(":").map(Number);
      const [eh, em] = data.focusScheduleEnd.split(":").map(Number);
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const startMins = sh * 60 + sm;
      const endMins = eh * 60 + em;

      const inWindow = nowMins >= startMins && nowMins < endMins;

      chrome.storage.sync.get({ enabled: true }, (curr) => {
        if (inWindow && !curr.enabled) {
          chrome.storage.sync.set({ enabled: true });
        } else if (!inWindow && curr.enabled) {
          chrome.storage.sync.set({ enabled: false });
        }
      });
    });
  }

  // ——————————————————————————————————————
  //  Message handling
  // ——————————————————————————————————————

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {

    // --- Heartbeat from content script ---
    if (msg.type === "HEARTBEAT") {
      const key = todayKey();
      chrome.storage.local.get([key, "dailyLimitMinutes"], (data) => {
        const mins = (data[key] || 0) + 0.5;
        const limit = data.dailyLimitMinutes || 0;

        chrome.storage.local.set({ [key]: mins });

        const display = mins < 60
          ? `${Math.round(mins)}m`
          : `${(mins / 60).toFixed(1)}h`;
        chrome.action.setBadgeText({ text: display });
        chrome.action.setBadgeBackgroundColor({ color: "#1a1a22" });
        chrome.action.setBadgeTextColor({ color: "#9b9ba7" });

        if (limit > 0 && mins >= limit) {
          chrome.action.setBadgeBackgroundColor({ color: "#ff3b30" });
          chrome.action.setBadgeTextColor({ color: "#ffffff" });
        }

        sendResponse({ todayMinutes: mins, limit });
      });
      return true;
    }

    // --- Get today's watch time ---
    if (msg.type === "GET_WATCH_TIME") {
      const key = todayKey();
      chrome.storage.local.get([key, "dailyLimitMinutes"], (data) => {
        sendResponse({
          todayMinutes: data[key] || 0,
          limit: data.dailyLimitMinutes || 0
        });
      });
      return true;
    }

    // --- Get weekly watch-time history (last 7 days) ---
    if (msg.type === "GET_WEEKLY_STATS") {
      const keys = [];
      for (let i = 6; i >= 0; i--) keys.push(dateKeyFor(i));
      chrome.storage.local.get(keys, (data) => {
        const days = keys.map((k) => ({
          date: k.replace("wt_", ""),
          minutes: data[k] || 0
        }));
        chrome.storage.local.get({ dailyLimitMinutes: 0 }, (ld) => {
          sendResponse({ days, limit: ld.dailyLimitMinutes || 0 });
        });
      });
      return true;
    }

    // --- Export all settings ---
    if (msg.type === "EXPORT_SETTINGS") {
      chrome.storage.sync.get(null, (syncData) => {
        chrome.storage.local.get(null, (localData) => {
          sendResponse({ sync: syncData, local: localData });
        });
      });
      return true;
    }

    // --- Import settings ---
    if (msg.type === "IMPORT_SETTINGS") {
      if (msg.sync) chrome.storage.sync.set(msg.sync);
      if (msg.local) chrome.storage.local.set(msg.local);
      sendResponse({ ok: true });
      return true;
    }
  });

  // ——————————————————————————————————————
  //  Keyboard shortcut
  // ——————————————————————————————————————

  chrome.commands.onCommand.addListener((command) => {
    if (command === "toggle-focus") {
      chrome.storage.sync.get({ enabled: true }, (data) => {
        chrome.storage.sync.set({ enabled: !data.enabled });
      });
    }
  });

  // ——————————————————————————————————————
  //  Alarms
  // ——————————————————————————————————————

  chrome.alarms.create("daily-reset", { periodInMinutes: 60 });
  chrome.alarms.create("schedule-check", { periodInMinutes: 5 });

  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === "daily-reset") {
      chrome.action.setBadgeText({ text: "" });
    }
    if (alarm.name === "schedule-check") {
      checkScheduledFocus();
    }
  });

  // ——————————————————————————————————————
  //  On install
  // ——————————————————————————————————————

  chrome.runtime.onInstalled.addListener(() => {
    chrome.storage.sync.get(null, (data) => {
      const defaults = {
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
        disableAmbientMode: true,
        blockedChannels: [],
        blockedKeywords: [],
        focusScheduleEnabled: false,
        focusScheduleDays: [1, 2, 3, 4, 5],
        focusScheduleStart: "09:00",
        focusScheduleEnd: "17:00"
      };
      const merged = { ...defaults };
      for (const k of Object.keys(defaults)) {
        if (data[k] !== undefined) merged[k] = data[k];
      }
      chrome.storage.sync.set(merged);
    });
    chrome.storage.local.get("dailyLimitMinutes", (localData) => {
      if (localData.dailyLimitMinutes === undefined) {
        chrome.storage.local.set({ dailyLimitMinutes: 0 });
      }
    });
    chrome.action.setBadgeText({ text: "" });
  });
})();
