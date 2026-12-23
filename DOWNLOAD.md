# Download Apex Drift

Apex Drift installs straight to your phone, iPad, or computer as a fullscreen offline app — no app store needed.

## Option 1: Install Direct to Your Device (Easiest)

First, turn on GitHub Pages once (if you haven't yet):

1. Open your repo on GitHub and go to **Settings → Pages**.
2. Under **Build and deployment → Source**, pick **GitHub Actions**.
3. Wait about 1 minute for the **Deploy Installable App to GitHub Pages** action to finish.
4. Open your live link: `https://<your-username>.github.io/<repo-name>/`

Then install it as an app:

- **iPhone / iPad (Safari)**: Tap the **Share** button → **Add to Home Screen** → **Add**.
- **Android (Chrome)**: Tap the **Install App** button in the top bar (or **⋮ → Install app**).
- **Computer (Chrome / Edge)**: Click the **Install** icon in the right side of the address bar.

## Option 2: Download the Project Files (.zip)

1. Click the green **`<> Code`** button at the top of your GitHub repository page.
2. Click **Download ZIP** and unzip it.
3. Inside the folder, run:

```bash
npm install
npm run dev
```

To build the standalone app files into `dist/`:

```bash
npm run build
```

## iPad Pro 120 FPS Tip

To unlock true 120 Hz in Safari on iPad Pro:
1. Turn off **Low Power Mode**.
2. Go to **Settings → Apps → Safari → Advanced → Feature Flags**.
3. Turn off **Prefer Page Rendering Updates near 60fps**.
