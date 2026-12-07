# YouTube Focus Mode

A Manifest V3 browser extension that keeps YouTube focused strictly on the video you are playing — nothing else.

## Features

### Core (v1)
- **Ban YouTube Shorts** — Removes Shorts shelves, navigation links, channel tabs, and redirects any `/shorts` URL away immediately.
- **Block Recommendations** — Clears the Home page recommendation grid, filter chips, and algorithmic feeds.
- **Hide Related Videos** — Removes the watch-page sidebar, "Up Next" / autoplay suggestions, and end-screen video cards, centering the active player (while preserving your playlist queue when watching a playlist).
- **Hide Playlists** — Separate toggle to hide the playlist queue panel on watch pages if you want an even cleaner player view.
- **Hide Comments & Live Chat** — Strips comments section and live chat so only the video remains.

### New in v2
- **Watch Time Tracker & Daily Limit** — A background service worker tracks your viewing minutes per day. Set a daily limit in the popup and get a persistent red warning banner when you exceed it. The toolbar badge shows your running total.
- **Auto Theater Mode** — Automatically clicks the theater-mode button on watch pages so the video fills your screen edge to edge.
- **Grayscale Thumbnails** — Desaturates all thumbnails on search and subscription pages to reduce dopamine-driven browsing. Hover restores color.
- **Home → Subscriptions Redirect** — Opening `youtube.com` redirects to `/feed/subscriptions` so you only see channels you intentionally follow.
- **Keyboard Shortcut (Alt+F)** — Instantly toggles the entire extension on or off from anywhere, no popup needed.

## Project Structure

```
youtube-focus-extension/
├── manifest.json             — Extension manifest (MV3)
├── icons/                    — Extension icons (16, 48, 128 px)
├── src/
│   ├── background.js         — Service worker: watch-time tracking, daily limit, Alt+F shortcut
│   ├── content.js            — Injected at document_start: applies rules, SPA navigation, heartbeat
│   ├── styles.css            — All CSS hiding rules, gated on HTML root classes
│   ├── popup.html            — Toolbar popup UI
│   ├── popup.css             — Popup styling (dark theme)
│   └── popup.js              — Popup logic: toggle persistence, watch-time display, limit input
└── README.md
```

## Load Unpacked (Chrome / Edge / Brave)

1. Open `chrome://extensions` (or `edge://extensions`).
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select this folder (`youtube-focus-extension`).
4. Open YouTube and click the extension icon in the toolbar to customize toggles.
5. Press **Alt+F** on any page to toggle Focus Mode instantly.
