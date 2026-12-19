# TALLAP — Interactive Landing Page (Hostinger + Git)

A minimal, full-viewport interactive particle & light-sweep animation for **TALLAP**, ready for zero-build Git deployment on **Hostinger**.

## Files

- `index.html` — Minimal fullscreen canvas stage (`TALLAP`).
- `styles.css` — Deep cosmic aurora backdrop and reduced-motion fallback.
- `script.js` — 60fps HTML5 Canvas particle constellation, periodic light wave, cursor gravity ripple, and click/tap shockwave bursts.
- `favicon.svg` — Minimal `T` monogram icon.
- `.htaccess` — Caching and security headers for Hostinger's web server.

## Deploy to Hostinger via Git

1. Push to GitHub:
   ```bash
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
   git push -u origin main
   ```
2. In **Hostinger hPanel → Advanced → Git**, enter your GitHub repo URL, set branch to `main`, leave Install Path blank (`public_html`), click **Create**, and click **Deploy**.
3. *(Optional)* Copy the **Auto Deployment** Webhook URL from Hostinger and paste it into GitHub **Settings → Webhooks** (`application/json`) so every `git push` deploys automatically.
