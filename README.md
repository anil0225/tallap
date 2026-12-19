# Personal Landing Page (Hostinger + Git)

A clean, fast, zero-build personal landing page designed for effortless Git deployment on **Hostinger**.

## Files

- `index.html` — Page structure and content (edit your name, bio, projects, email, and social links here).
- `styles.css` — Theme colors (`:root` variables at the top), glassmorphic cards, bento layout, and animations.
- `script.js` — Live clock, cursor/card spotlight glow, scroll reveals, mobile menu, and copy-email button.
- `favicon.svg` — Site icon shown in browser tabs.
- `.htaccess` — Caching and security headers for Hostinger's web server.

## Deploy to Hostinger via Git

### 1. Push this repo to GitHub
Create a new repository on GitHub (public or private), then run:

```bash
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

*(If your GitHub repo is **private**, you'll copy Hostinger's SSH key in step 2 and add it under GitHub repo → **Settings → Deploy keys**.)*

### 2. Connect the repo in Hostinger hPanel
1. Log in to **Hostinger hPanel** and select your hosting plan / domain.
2. Go to **Advanced → Git** in the sidebar.
3. Under **Create a New Repository**:
   - **Repository**: Paste your GitHub repo URL (use the SSH URL if the repo is private, or HTTPS if public).
   - **Branch**: `main`
   - **Install Path**: Leave blank to deploy directly into `public_html/` (make sure `public_html` is empty first, or back up any default `default.php`).
4. Click **Create**, then click **Deploy**.

### 3. Enable Automatic Deploys on `git push` (Optional, Recommended)
1. In Hostinger **Advanced → Git**, click **Auto Deployment** next to your repository and copy the **Webhook URL**.
2. In your GitHub repo, go to **Settings → Webhooks → Add webhook**:
   - **Payload URL**: Paste Hostinger's Webhook URL.
   - **Content type**: `application/json`
   - Leave **Just the push event** selected and click **Add webhook**.

Now every time you edit your site and run `git push`, Hostinger automatically updates your live domain in seconds.
