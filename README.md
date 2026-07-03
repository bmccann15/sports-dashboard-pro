# Sports Dashboard Pro

A polished McCann Apps-style sports dashboard for favorite teams, live scores, upcoming games, finals, and selectable competitions such as the FIFA World Cup.

## Version

v1.0.0

## What is included

- Vite + React + TypeScript app
- GitHub Pages workflow configured for `sports-dashboard-pro`
- PWA manifest
- Service worker for offline app shell caching
- Apple touch icon, favicon, 192x192 icons, 512x512 icons, and maskable adaptive icons
- Favorites saved locally in the browser
- Selectable competitions and tournaments
- World Cup display mode: all games or favorite teams only
- Auto-refresh every minute while the app is open

## GitHub Pages setup

Repository name should be:

```text
sports-dashboard-pro
```

The app is configured for this public URL:

```text
https://bmccann15.github.io/sports-dashboard-pro/
```

## Upload instructions

1. Upload all files and folders in this project to the root of the GitHub repository.
2. Commit to the `main` branch.
3. Go to **Settings → Pages**.
4. Under **Build and deployment**, choose **GitHub Actions**.
5. Go to the **Actions** tab and confirm the deployment succeeds.

## Notes

The app uses public ESPN scoreboard endpoints from the browser. Some tournaments may only show games when ESPN has an active scoreboard feed for that competition.

The GitHub Action uses `npm install` instead of `npm ci`, so it does not require a committed `package-lock.json` and avoids lockfile mismatch errors.
