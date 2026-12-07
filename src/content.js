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
    disableAmbientMode: true,
    blockedChannels: [],
    blockedKeywords: []
  };

  let settings = { ...DEFAULT_SETTINGS };
  let settingsLoaded = false;

  const CLASS_MAP = {
    blockRecommendations: "ytf-block-recommendations",
    hideRelated: "ytf-hide-related",
    hidePlaylists: "ytf-hide-playlists",
    banShorts: "ytf-ban-shorts",
    hideComments: "ytf-hide-comments",
    grayscaleThumbnails: "ytf-grayscale-thumbs",
    hideNotifications: "ytf-hide-notifications",
    disableAmbientMode: "ytf-no-ambient"
  };

  // ——————————————————————————————————————
  //  Core class toggling & playlist state
  // ——————————————————————————————————————

  function updatePlaylistState() {
    const root = document.documentElement;
    if (!root) return;

    const onWatch = window.location.pathname.startsWith("/watch");
    if (!onWatch) {
      root.classList.remove("ytf-in-playlist");
      return;
    }

    const hasListParam = new URLSearchParams(window.location.search).has("list");
    const hasPlaylistAttr = Boolean(document.querySelector("ytd-watch-flexy[playlist]"));
    const hasVisiblePanel = Boolean(
      document.querySelector("ytd-watch-flexy ytd-playlist-panel-renderer#playlist:not([hidden])")
    );

    root.classList.toggle("ytf-in-playlist", hasListParam || (hasPlaylistAttr && hasVisiblePanel));
  }

  function applyClasses() {
    const root = document.documentElement;
    if (!root) return;
    for (const [key, className] of Object.entries(CLASS_MAP)) {
      root.classList.toggle(className, Boolean(settings.enabled && settings[key]));
    }
    updatePlaylistState();
  }

  // ——————————————————————————————————————
  //  Shorts ban
  // ——————————————————————————————————————

  function isShortsUrl(urlString) {
    try {
      const url = new URL(urlString, window.location.origin);
      return url.pathname === "/shorts" || url.pathname.startsWith("/shorts/");
    } catch {
      return window.location.pathname.startsWith("/shorts");
    }
  }

  function enforceShortsBan(targetUrl = window.location.href) {
    if (!settingsLoaded || !settings.enabled || !settings.banShorts) return;
    if (isShortsUrl(targetUrl)) {
      const dest = settings.redirectHomeToSubs
        ? "https://www.youtube.com/feed/subscriptions"
        : "https://www.youtube.com/";
      window.location.replace(dest);
    }
  }

  function scrubShortsDomNodes(rootNode = document) {
    if (!settings.enabled || !settings.banShorts) return;
    if (!rootNode || typeof rootNode.querySelectorAll !== "function") return;
    const shortsLinks = rootNode.querySelectorAll('a[href^="/shorts/"], a[href="/shorts"]');
    for (const link of shortsLinks) {
      const container =
        link.closest("ytd-reel-shelf-renderer") ||
        link.closest("ytd-rich-shelf-renderer") ||
        link.closest("ytd-rich-item-renderer") ||
        link.closest("ytd-video-renderer") ||
        link.closest("ytd-grid-video-renderer") ||
        link.closest("ytd-guide-entry-renderer") ||
        link.closest("ytd-mini-guide-entry-renderer") ||
        link.closest("grid-shelf-view-model");
      if (container) container.style.setProperty("display", "none", "important");
    }
  }

  // ——————————————————————————————————————
  //  Autoplay kill
  // ——————————————————————————————————————

  function disableAutoplayIfPresent() {
    if (!settings.enabled || !settings.hideRelated) return;
    const btn = document.querySelector('.ytp-autonav-toggle-button[aria-checked="true"]');
    if (btn) btn.click();
  }

  // ——————————————————————————————————————
  //  Auto Theater Mode
  // ——————————————————————————————————————

  function engageTheaterMode() {
    if (!settings.enabled || !settings.autoTheater) return;
    if (!window.location.pathname.startsWith("/watch")) return;
    const player = document.querySelector("ytd-watch-flexy");
    if (player && !player.hasAttribute("theater")) {
      const btn = document.querySelector(".ytp-size-button");
      if (btn) btn.click();
    }
  }

  // ——————————————————————————————————————
  //  Home → Subscriptions redirect
  // ——————————————————————————————————————

  function isHomeUrl(urlString) {
    try {
      const url = new URL(urlString, window.location.origin);
      const isYtHost =
        url.hostname === "www.youtube.com" ||
        url.hostname === "youtube.com" ||
        url.hostname === "m.youtube.com";
      if (!isYtHost) return false;
      return url.pathname === "/" || url.pathname === "/feed" || url.pathname === "/feed/";
    } catch {
      const path = window.location.pathname;
      return path === "/" || path === "/feed" || path === "/feed/";
    }
  }

  function redirectHomeToSubs(targetUrl = window.location.href) {
    if (!settingsLoaded || !settings.enabled || !settings.redirectHomeToSubs) return;
    if (isHomeUrl(targetUrl)) {
      window.location.replace("https://www.youtube.com/feed/subscriptions");
    }
  }

  // ——————————————————————————————————————
  //  NEW: Channel & Keyword Blocklist
  // ——————————————————————————————————————

  function applyBlocklists(rootNode = document) {
    if (!settings.enabled) return;
    const channels = settings.blockedChannels || [];
    const keywords = settings.blockedKeywords || [];
    if (channels.length === 0 && keywords.length === 0) return;
    if (!rootNode || typeof rootNode.querySelectorAll !== "function") return;

    // Video renderers that could contain channel names or titles
    const renderers = rootNode.querySelectorAll(
      "ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-compact-video-renderer"
    );

    for (const renderer of renderers) {
      const channelEl =
        renderer.querySelector("#channel-name a, .ytd-channel-name a, #text.ytd-channel-name") ||
        renderer.querySelector("ytd-channel-name #text");
      const titleEl =
        renderer.querySelector("#video-title") ||
        renderer.querySelector("h3 a#video-title-link");

      const channelName = channelEl?.textContent?.trim().toLowerCase() || "";
      const titleText = titleEl?.textContent?.trim().toLowerCase() || "";

      let shouldHide = false;

      for (const ch of channels) {
        if (ch && channelName.includes(ch.toLowerCase())) {
          shouldHide = true;
          break;
        }
      }

      if (!shouldHide) {
        for (const kw of keywords) {
          if (kw && (titleText.includes(kw.toLowerCase()) || channelName.includes(kw.toLowerCase()))) {
            shouldHide = true;
            break;
          }
        }
      }

      if (shouldHide) {
        renderer.style.setProperty("display", "none", "important");
      }
    }
  }

  // ——————————————————————————————————————
  //  NEW: Disable Ambient/Cinematic Mode
  // ——————————————————————————————————————

  function disableAmbientMode() {
    if (!settings.enabled || !settings.disableAmbientMode) return;

    // The ambient mode toggle lives inside the settings menu on watch pages
    const ambientToggle = document.querySelector(
      'button[aria-label*="Ambient"] , .ytp-menuitem:has(.ytp-menuitem-label)'
    );

    // Also kill the cinematic lighting container directly
    const cinematicContainer = document.querySelector(
      "#cinematics, #cinematics-container, .html5-video-player .ytp-cued-thumbnail-overlay"
    );
    if (cinematicContainer) {
      cinematicContainer.style.setProperty("display", "none", "important");
    }
  }

  // ——————————————————————————————————————
  //  Watch-time heartbeat (30s tick)
  // ——————————————————————————————————————

  let heartbeatInterval = null;

  function startHeartbeat() {
    stopHeartbeat();
    heartbeatInterval = setInterval(() => {
      if (document.hidden) return;
      const video = document.querySelector("video");
      if (video && !video.paused && !video.ended) {
        chrome.runtime?.sendMessage?.({ type: "HEARTBEAT" }).catch(() => {});
      }
    }, 30000);
  }

  function stopHeartbeat() {
    if (heartbeatInterval) {
      clearInterval(heartbeatInterval);
      heartbeatInterval = null;
    }
  }

  // ——————————————————————————————————————
  //  Watch-time limit warning banner
  // ——————————————————————————————————————

  function injectTimeLimitBanner(minutesWatched, limitMinutes) {
    if (!limitMinutes || minutesWatched < limitMinutes) {
      const existing = document.getElementById("ytf-time-banner");
      if (existing) existing.remove();
      return;
    }
    if (document.getElementById("ytf-time-banner")) return;

    const banner = document.createElement("div");
    banner.id = "ytf-time-banner";
    banner.textContent = `⏱ You've watched ${Math.round(minutesWatched)} minutes today (limit: ${limitMinutes}m). Consider taking a break.`;
    banner.style.cssText = `
      position: fixed; top: 0; left: 0; right: 0; z-index: 999999;
      padding: 10px 16px; text-align: center;
      background: #ff3b30; color: #fff;
      font-family: "YouTube Sans","Roboto",Arial,sans-serif;
      font-size: 14px; font-weight: 500; cursor: pointer;
    `;
    banner.title = "Click to dismiss";
    banner.addEventListener("click", () => banner.remove());
    document.body.appendChild(banner);
  }

  function checkTimeLimit() {
    chrome.runtime?.sendMessage?.({ type: "GET_WATCH_TIME" })
      .then((resp) => {
        if (resp) injectTimeLimitBanner(resp.todayMinutes, resp.limit);
      })
      .catch(() => {});
  }

  // ——————————————————————————————————————
  //  Apply all rules
  // ——————————————————————————————————————

  function applyAll() {
    applyClasses();
    enforceShortsBan();
    redirectHomeToSubs();
    scrubShortsDomNodes();
    disableAutoplayIfPresent();
    engageTheaterMode();
    disableAmbientMode();
    applyBlocklists();
  }

  // ——————————————————————————————————————
  //  Initialization (runs at document_start)
  // ——————————————————————————————————————

  // Apply CSS classes early to prevent visual flash; wait for storage before redirects
  applyClasses();

  if (typeof chrome !== "undefined" && chrome.storage?.sync) {
    chrome.storage.sync.get(DEFAULT_SETTINGS, (stored) => {
      if (chrome.runtime?.lastError) return;
      settings = { ...DEFAULT_SETTINGS, ...stored };
      settingsLoaded = true;
      applyAll();
      startHeartbeat();
      checkTimeLimit();
    });

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "sync") return;
      for (const key of Object.keys(DEFAULT_SETTINGS)) {
        if (changes[key]) {
          settings[key] = changes[key].newValue;
        }
      }
      settingsLoaded = true;
      applyAll();
    });
  }

  // ——————————————————————————————————————
  //  SPA navigation & mutation observer
  // ——————————————————————————————————————

  window.addEventListener("yt-navigate-start", (event) => {
    const rawUrl =
      event?.detail?.url ||
      event?.detail?.endpoint?.commandMetadata?.webCommandMetadata?.url;
    if (!rawUrl) return;
    const nextUrl = new URL(rawUrl, window.location.origin).href;
    enforceShortsBan(nextUrl);
    redirectHomeToSubs(nextUrl);
  }, true);

  window.addEventListener("yt-navigate-finish", () => {
    applyAll();
    checkTimeLimit();
  }, true);

  window.addEventListener("popstate", () => {
    enforceShortsBan();
    redirectHomeToSubs();
    updatePlaylistState();
  }, true);

  document.addEventListener("click", (event) => {
    if (!settingsLoaded || !settings.enabled) return;
    const anchor = event.target?.closest?.("a[href]");
    if (!anchor) return;

    if (settings.banShorts && isShortsUrl(anchor.href)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    if (settings.redirectHomeToSubs && isHomeUrl(anchor.href)) {
      event.preventDefault();
      event.stopPropagation();
      if (window.location.pathname !== "/feed/subscriptions") {
        window.location.assign("https://www.youtube.com/feed/subscriptions");
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  }, true);

  let lastUrl = window.location.href;
  const observer = new MutationObserver((mutations) => {
    if (window.location.href !== lastUrl) {
      lastUrl = window.location.href;
      applyAll();
    } else {
      updatePlaylistState();
    }
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          scrubShortsDomNodes(node);
          applyBlocklists(node);
        }
      }
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });

  setInterval(() => {
    if (window.location.pathname.startsWith("/watch")) {
      checkTimeLimit();
      disableAmbientMode();
    }
  }, 60000);
})();
