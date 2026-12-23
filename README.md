# Apex Drift

A vibrant low-poly 3D arcade drifting game built with React, Three.js, Vite, and Tailwind CSS — tuned for smooth 60/120 FPS touch play on iPad Pro, phones, and desktop as an installable Progressive Web App (PWA).

**Want to install it right now? Open [`DOWNLOAD.md`](./DOWNLOAD.md).**

## Direct Install from GitHub (2 Minutes)

This repository includes an automatic GitHub Pages workflow (`.github/workflows/deploy-pages.yml`) that builds and publishes Apex Drift as a direct-install app:

1. In your GitHub repo, open **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Wait about 1 minute for the **Deploy Installable App to GitHub Pages** action to finish.
4. Open the published link (`https://<your-username>.github.io/<repo-name>/`) on your phone, iPad, or computer.
5. Install directly to your Home Screen:
   - **iPhone / iPad (Safari)**: Tap **Share → Add to Home Screen**
   - **Android (Chrome)**: Tap the in-game **Install App** button (or **⋮ → Install app**)
   - **Desktop (Chrome / Edge)**: Click the **Install** icon in the address bar

> **120 Hz ProMotion tip on iPad Pro Safari**: Turn off Low Power Mode and disable **Prefer Page Rendering Updates near 60fps** in **Settings → Apps → Safari → Advanced → Feature Flags**.

## Features

- **11 Unlockable Cars** with custom steering wheels, bespoke MPH dashboards, level unlocks, and balanced active abilities
- **Dynamic Tracks Every Level** cycling across 6 worlds (`Sky Circuit`, `Sunset Canyon`, `Emerald Alps`, `Sakura Dusk`, `Coral Atoll`, `Frost Peak`) and 6 track layouts (`Grand Sweeper`, `Twin Hairpin`, `Figure-S Bend`, `Star Chicane`, `Canyon Oval`, `Sky Clover`)
- **Trick & Glitch Book** with live animated previews for 4 tricks and 5 speedrunner glitches
- **Performance & Controls** featuring `Smooth / HD / Ultra / 4K` presets, `60 / 120 FPS` modes, resolution auto-scaling, live FPS readout, and steering assist settings
- **Player Titles** unlocked by leveling up or redeeming title codes in **Settings → Titles**

## Public Title Codes

Open **Settings → Titles** and enter any of these codes:

| Title | Code |
| --- | --- |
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
