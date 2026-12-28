# ♥️ Herzln – Card Game Companion

A modern, responsive Progressive Web App (PWA) for the Austrian card game **Herzln** (played with *Schnapskarten*) for 3 or 4 players.

The app has zero external dependencies and requires no build step. It works completely offline and is ideal for hosting via **GitHub Pages** or opening directly from your local file system.

## ✨ Features

* **👥 3 or 4 Players & Profiles:** Customizable player names with quick selection for returning players, profile renaming, and duplicate merging.
* **🃏 Automatic Dealer Tracking:** Freely choose the starting dealer in the first phase; after that, the dealer rotates automatically clockwise.
* **🔢 Optional Points Mode:** Play with full automatic score calculation or in a lightweight mode that only tracks the dealer and current phase.
* **⚙️ Flexible House Rules:** Customize point values for every phase as well as the payout split for *Unter ansetzen* in Settings, with one-tap reset to defaults.
* **⚡ Fast & Safe Input:** Hold-to-repeat on `+` and `−` buttons (swipe-safe on touchscreens), keyboard support (`Enter`/`Space`), and protection against accidental double-tap zoom on iPad.
* **📱 Responsive & PWA:** Optimized for smartphones, iPads (portrait and landscape with split-view and a 2×2 input grid), and desktop browsers—including app installation, offline caching, and automatic updates.
* **📊 Player Statistics:** Tap any player in the standings or history to see exact counts for tricks (*Stiche*), Hearts (*Herz*), *Ober*, King of Hearts (*Herz König*), and *Unter ansetzen* placements.
* **🏅 Table Awards:** Automatic awards such as *Herz-König-Magnet*, *Ober-Sammler*, *Herz-Brecher*, *Stich-Maschine*, *Unter-Legende*, and *Glückspilz*.
* **🏆 All-Time Leaderboard & Archive:** Save completed game nights locally, compare all-time stats, share results, and delete entries with a confirmation dialog.
* **💾 Backup (Export & Import):** Export and import your full game state, player profiles, archive, and theme as a JSON file.
* **📤 Share Results:** Generate a ready-to-send summary (podium & awards) for WhatsApp or other messaging apps with a single tap.
* **📖 Built-In Rules:** Complete Herzln ruleset accessible anytime directly inside the app.
* **🌙 Dark Mode & 👁️ Wake Lock:** Eye-friendly dark theme for game nights and an optional screen wake lock toggle (`👁️`/`💤`) to keep the display awake at the table.
* **↩️ Undo & Auto-Save:** Automatic saving to `localStorage` plus undo support for the last phase, after deleting an archived game, and after starting a new game.

## 🃏 The 5 Phases (Default Scoring)

| Phase | Goal | Default Scoring | Pot Share |
| :--- | :--- | :--- | :--- |
| **1. Stiche (Tricks)** | Avoid winning tricks | −1 pt per trick | 8 pts (4p) / 10 pts (3p) |
| **2. Herz (Hearts)** | Avoid taking Heart cards | −1 pt per Heart | 8 pts (8 cards) |
| **3. Ober** | Avoid taking Ober cards | −2 pts per Ober | 8 pts (4 Ober) |
| **4. Herz König (King of Hearts)** | Avoid taking the King of Hearts | −8 pts | 8 pts (1 card) |
| **5. Unter ansetzen** | Empty your hand first | Plus points by rank | +32 pts (4p) / +34 pts (3p) |

**Default Payout Split for *Unter ansetzen***

* **4 Players (32 points):** 1st `+15` · 2nd `+10` · 3rd `+5` · 4th `+2`
* **3 Players (34 points):** 1st `+20` · 2nd `+10` · 3rd `+4`

## 📁 Project Structure

```text
├── index.html      # Entry point & Content-Security-Policy
├── styles.css      # Responsive styling (Light/Dark mode, iPad & desktop layouts)
├── storage.js      # localStorage persistence, state validation & JSON backup
├── logic.js        # Phase config, scoring, undo, profiles & statistics
├── ui.js           # HTML rendering for screens & modals
├── app.js          # Event handling, keyboard/touch controls & PWA lifecycle
├── manifest.json   # PWA manifest (icons, standalone display mode)
├── sw.js           # Service Worker (offline cache & network timeout fallback)
└── tests.js        # Unit tests for logic, profiles, backup & state recovery
```

## 🚀 Usage & Hosting

### Option 1: GitHub Pages (Recommended)

1. Place all files in the root directory of your repository.
2. Go to **Settings → Pages** in your repository.
3. Under **Build and deployment → Source**, select **Deploy from a branch** and choose `main` (`/ (root)`).
4. After 1–2 minutes, the app will be live at `https://<your-username>.github.io/Herzln/`.

*Privacy note:* The app includes `<meta name="robots" content="noindex, nofollow">` so private game groups are not indexed by search engines.

### Option 2: Install as a PWA

* **Android / Desktop (Chrome):** Tap the **“📲 App installieren”** button inside the app, or use the browser menu (**Install app** / **Add to Home screen**).
* **iPhone / iPad (Safari):** Open the link in Safari → **Share icon** → **Add to Home Screen**.

### Option 3: Local / Offline

Download the repository and double-click `index.html` to open it directly in your browser—no web server or internet connection required.

## 🧪 Running Tests

Unit tests covering scoring, undo, player profiles, duplicate names, backup export/import, and corrupted state recovery are included:

```bash
node tests.js
```

## 💾 Data Storage

All game states, player profiles, settings, and the archive are stored exclusively locally in your browser (`localStorage`). You can export all data as a JSON file at any time via **Archiv / Einstellungen → Backup sichern** and restore it on another device. There is no tracking, no third-party cookies, and no server communication.

## 🛠️ Technology

* Plain HTML5, CSS3 & Vanilla JavaScript (modularized without ES modules for full `file://` compatibility)
* Progressive Web App (Service Worker + Web App Manifest)
* No frameworks, no build step, no external CDNs