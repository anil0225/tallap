# TALLAP — Interactive Landing Page (Hostinger + Git)

A minimal, full-viewport interactive particle & light-sweep animation for **TALLAP**, ready for zero-build Git deployment on **Hostinger**.

## Files

- `index.html` — Minimal fullscreen canvas stage (`TALLAP`).
- `styles.css` — Deep cosmic aurora backdrop and reduced-motion fallback.
- `script.js` — 60fps HTML5 Canvas particle constellation, periodic light wave, cursor gravity ripple, and click/tap shockwave bursts.
- `favicon.svg` — Minimal `T` monogram icon.
- `.htaccess` — Caching and security headers for Hostinger's web server.

## Deploy to Hostinger via Git

1. Push updates anytime:
   ```bash
   git push origin main
   ```
2. In **Hostinger hPanel → Advanced → Git**, enter:
   - **Repository**: `https://github.com/anil0225/tallap.git`
   - **Branch**: `main`
   - **Install Path**: Leave blank (`public_html`)
   - Click **Create**, then **Deploy**.
3. *(Optional)* Copy the **Auto Deployment** Webhook URL from Hostinger and paste it into GitHub **Settings → Webhooks** (`application/json`) so every `git push` deploys automatically.
