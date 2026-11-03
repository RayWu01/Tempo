# Tempo

Chrome new-tab extension: local focus timer, todos, Later shortcuts, tabs, and a daily timeline.

## Develop

```bash
npm install
npm run dev
```

`npm run dev` writes a hot-reloadable extension folder to `dist-dev`. It needs the dev server running. Daily-use Chrome installations should load `dist`, produced by `npm run build`; development will not overwrite that folder.

## History

For a standalone browser preview with simulated records, run `npm run dev:preview` and open `http://127.0.0.1:4173/`. Preview data is isolated from the installed extension. See [preview instructions](preview/README.md).

Click **History ↗** beside **Today** to open monthly records in a new tab. Select a day for its task-colored timeline and task totals, sorted by duration. Click a task row or its total to expand the chronological segments. Thin bars compare each task's share of the day's recorded time; no session counts are shown. The timeline defaults to 09:00–20:00 and expands for earlier or later records. Calendar shades use fixed duration thresholds (under 1h, 1–2h, 2–4h, 4h+). Monthly averages count only days with recorded sessions. Overnight sessions are apportioned across local calendar days.

New records no longer silently remove entries beyond 500. Previously removed records cannot be recovered. Data remains in this Chrome profile; update by rebuilding and clicking **Reload** at `chrome://extensions`, without uninstalling Tempo.

## Install (from source)

1. `npm run build`
2. Open `chrome://extensions`
3. Enable **Developer mode**
4. **Load unpacked** → select this project’s `dist` folder
5. Open a new tab

## Install (packaged zip)

A ready-to-load build is in [`release/tempo-chrome-extension-0.7.0.zip`](release/tempo-chrome-extension-0.7.0.zip).

1. Unzip the archive
2. `chrome://extensions` → Developer mode → **Load unpacked** → select the unzipped folder

Or rebuild the zip yourself:

```bash
npm run build
cd dist && zip -r ../release/tempo-chrome-extension-0.7.0.zip . -x "*.DS_Store" -x ".vite/*"
```

## Notes

- One-button Start Timer / End; sessions appear under **Today**
- Left: Todo + Later · Right: Tabs
- Data stays in `chrome.storage.local` on this machine only
