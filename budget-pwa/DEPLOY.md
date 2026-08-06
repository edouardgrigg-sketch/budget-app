# Wealth Command — install on iPhone

## Open the app

The production address is configured through the connected Vercel project for this repository.

## Install from Safari

1. Open the deployed Wealth Command address in **Safari**.
2. Tap the **Share** button.
3. Select **Add to Home Screen**.
4. Keep the name **Wealth Command**, then tap **Add**.

It will open full-screen and cache the app shell for offline loading.

## Data boundary

The current app stores edits in the browser on that device. It includes a JSON backup and restore function under **More → Data & backup**. Demo banking records are illustrative and do not connect to a live financial institution.

A real Open Banking connection requires a protected backend, server-side provider credentials, regulated consent flow, encrypted persistent storage and provider onboarding. Never enter banking passwords into this client app.

## Deploy

From the `budget-pwa` project directory:

```bash
npm run check
```

Vercel should use:

- Build command: `npm run build`
- Output directory: `dist`

Every merge to the production branch triggers a new deployment in the connected Vercel project.
