# Deploy Budget PWA — ~10 minutes

## Step 1 — Upload to GitHub
1. Go to github.com → click **+** → **New repository**
2. Name it `budget-app`, keep it **Public**, click **Create repository**
3. Click **uploading an existing file**
4. Drag in ALL the files from this zip (keeping the folder structure)
5. Click **Commit changes**

## Step 2 — Deploy on Vercel
1. Go to vercel.com → **Sign up with GitHub**
2. Click **Add New Project** → select your `budget-app` repo
3. Vercel auto-detects Vite — just click **Deploy**
4. In ~1 minute you get a URL like `budget-app.vercel.app`

## Step 3 — Install on your phone
**iPhone (Safari):**
1. Open your Vercel URL in Safari
2. Tap the **Share** button (box with arrow)
3. Tap **Add to Home Screen**
4. Tap **Add** — done ✓

**Android (Chrome):**
1. Open your Vercel URL in Chrome
2. Tap the **⋮** menu
3. Tap **Add to Home screen** — done ✓

## Making updates later
1. Edit `src/App.jsx` on GitHub (pencil icon) or clone locally
2. Vercel auto-redeploys every time you push — usually under 1 minute
3. Your phone app updates automatically on next open

## Data
- Data saves to your phone's browser storage (localStorage)
- It persists unless you clear browser data
- Works fully offline once installed
