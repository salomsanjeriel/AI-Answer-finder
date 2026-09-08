# AI Answer Finder - Chrome Extension (Phase 1)

AI Answer Finder is a modern Chrome Extension built with **React**, **TypeScript**, **Vite**, and **Chrome Manifest V3**. 

This repository contains the **Phase 1 foundation**, setting up production-grade architecture, type-safe messaging, clean UI components, and build configurations.

---

## 📁 Final Project Structure

```text
AI-Answer-Finder/
├── public/
│   ├── manifest.json              # Chrome Extension Manifest V3 configuration
│   └── icons/                     # Extension icons
│       ├── icon16.png             # 16x16 icon (favicon / toolbar)
│       ├── icon48.png             # 48x48 icon (extensions manager)
│       └── icon128.png            # 128x128 icon (Chrome Web Store / installation)
├── src/
│   ├── popup/                     # React Popup Application
│   │   ├── components/
│   │   │   ├── Header.tsx         # Header with branding & phase status badge
│   │   │   ├── ScanButton.tsx     # "Scan Screen" action button
│   │   │   ├── StatusBanner.tsx   # Informative status feedback banner
│   │   │   └── ResultCard.tsx     # Detected question and answer placeholders
│   │   ├── Popup.tsx              # Main Popup coordinator component
│   │   ├── Popup.css              # Modern dark-mode styling & glassmorphism
│   │   └── main.tsx               # React 19 root mounting point
│   ├── background/
│   │   └── index.ts               # Manifest V3 Background Service Worker
│   ├── content/
│   │   └── index.ts               # Content Script injected into web pages
│   ├── types/
│   │   ├── messages.ts            # Type definitions for messages, actions & state
│   │   └── index.ts               # Re-exports for shared types
│   └── utils/
│       └── messaging.ts           # Type-safe wrapper for chrome.runtime messaging
├── popup.html                     # HTML container for the popup UI
├── vite.config.ts                 # Multi-input build configuration for Chrome Extension
├── tsconfig.json                  # TypeScript compiler configuration
├── tsconfig.node.json             # TypeScript config for Vite configuration
├── package.json                   # Project dependencies and build scripts
└── README.md                      # Project documentation and setup guide
```

---

## 📄 File Purposes

| File / Directory | Purpose |
| :--- | :--- |
| `public/manifest.json` | Manifest V3 definition specifying permissions (`activeTab`, `storage`, `scripting`), background service worker, popup HTML, content script, and icons. |
| `public/icons/` | Contains the 16x16, 48x48, and 128x128 PNG icons required by Chrome. |
| `popup.html` | The entry HTML file that Chrome loads when the extension icon is clicked in the toolbar. |
| `src/popup/main.tsx` | Initializes the React application into `#root` inside `popup.html`. |
| `src/popup/Popup.tsx` | Main UI container. Orchestrates the extension state, user click events, and displays the Phase 1 placeholder message when "Scan Screen" is clicked. |
| `src/popup/components/Header.tsx` | Displays the extension branding ("AI Answer Finder") and phase indicator. |
| `src/popup/components/ScanButton.tsx` | Styled action button for scanning the screen. |
| `src/popup/components/StatusBanner.tsx` | Renders dynamic status messages (e.g. idle status, Phase 2 notice). |
| `src/popup/components/ResultCard.tsx` | Renders the placeholder areas for Detected Question and AI Answer. |
| `src/popup/Popup.css` | Custom modern CSS providing dark-mode aesthetics, gradient glow effects, and responsive layout. |
| `src/background/index.ts` | The Manifest V3 service worker running in the background. Handles lifecycle events and inter-script messaging. |
| `src/content/index.ts` | Content script running in the context of active web pages, ready for DOM inspection and screen overlay injection in Phase 2. |
| `src/types/messages.ts` | Centralized TypeScript interfaces for message actions, payloads, and scan results. |
| `src/utils/messaging.ts` | Safe helper functions to send runtime messages with fallback support. |
| `vite.config.ts` | Configures Vite to build `popup.html`, `background/index.ts`, and `content/index.ts` into a Chrome-ready `dist/` directory. |
| `package.json` | Defines project metadata, build scripts (`npm run build`), and minimal dependencies. |

---

## 🛠️ Build & Installation Instructions

### 1. Install Dependencies
Run the following command in the project directory:
```bash
npm install
```

### 2. Build the Extension
Compile TypeScript and build the production bundle:
```bash
npm run build
```

This generates a Chrome-extension-compatible `dist/` folder containing:
* `manifest.json`
* `popup.html`
* `src/background/background.js`
* `src/content/content.js`
* `assets/` (bundled JS & CSS)
* `icons/`

---

## 🧩 How to Load the Extension into Google Chrome

1. Open **Google Chrome**.
2. In the address bar, navigate to:
   ```text
   chrome://extensions
   ```
3. In the top right corner, enable **Developer mode** toggle.
4. Click the **"Load unpacked"** button in the top left corner.
5. Select the **`dist`** folder inside your project:
   ```text
   d:\2 nd Year study materials\AI-Answer-Finder\dist
   ```
6. The **"AI Answer Finder"** extension will now appear in your extensions list.
7. Click the extension icon in your Chrome toolbar to open the popup UI.

---

## 🚀 Behavior in Phase 1

* **Clicking "Scan Screen":**
  * Displays: `"Screen scanning will be implemented in Phase 2."`
  * Does **NOT** execute OCR or make external AI API calls.
  * No API keys are required or exposed.
