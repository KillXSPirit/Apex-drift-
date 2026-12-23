# Apex Drift

A vibrant low-poly 3D arcade drifting game built with React, Three.js, Vite, and Tailwind CSS — tuned for smooth 60/120 FPS touch play on iPad Pro, phones, and desktop as an installable Progressive Web App (PWA).

## Features

- **11 Unlockable Cars** with custom steering wheels, bespoke MPH dashboards, level unlocks, and balanced active abilities
- **Dynamic Tracks Every Level** cycling across 6 worlds (`Sky Circuit`, `Sunset Canyon`, `Emerald Alps`, `Sakura Dusk`, `Coral Atoll`, `Frost Peak`) and 6 track layouts (`Grand Sweeper`, `Twin Hairpin`, `Figure-S Bend`, `Star Chicane`, `Canyon Oval`, `Sky Clover`)
- **Trick & Glitch Book** with live animated previews for 4 tricks and 5 speedrunner glitches
- **Performance & Controls** featuring `Smooth / HD / Ultra / 4K` presets, `60 / 120 FPS` modes, resolution auto-scaling, live FPS readout, and steering assist settings
- **Player Titles** unlocked by leveling up or redeeming secret codes in **Settings → Titles**
- **Installable Offline App (PWA)** with fullscreen display on iPhone, iPad, Android, and desktop

## Title Redeem Codes

Open **Settings → Titles** and enter any of these codes:

| Title | Code |
| --- | --- |
| OWNER | `OWNER-APEX` |
| DEVELOPER | `DEV-APEX` |
| DRIFT KING | `PRO-DRIFT` |
| GLITCH MASTER | `GLITCH-GOD` |
| SKY LEGEND | `LEGEND-99` |
| APEX PRO | `TURBO-120` |

## Run Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Turn It Into an App

- **Web App (iPhone / iPad / Android)**: Host the built `dist/` folder on Vercel, Netlify, or GitHub Pages, open it in Safari or Chrome, then tap **Share → Add to Home Screen** (iOS/iPadOS) or **Install App** (Android).
- **120 Hz ProMotion tip on iPad Pro Safari**: Turn off Low Power Mode and disable **Prefer Page Rendering Updates near 60fps** in **Settings → Apps → Safari → Advanced → Feature Flags**.
- **Native App Wrapper (optional)**: Because the project builds to a standard static `dist/` folder, you can wrap it with [Capacitor](https://capacitorjs.com/) for an iOS/Android app bundle.
