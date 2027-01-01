# Tempo

**English** | [简体中文](README.zh-CN.md)

**[Download Tempo 0.8.0 for Chrome (.zip)](https://github.com/RayWu01/Tempo/raw/refs/heads/main/release/tempo-chrome-extension-0.8.0.zip)** · [Installation steps](#install)

Ready to use; no build tools needed. Extract the ZIP, then load its folder in Chrome Developer mode. GitHub downloads do not install automatically.

**Open a new tab. Remember what you were doing.**

You open your browser to look something up. An article catches your eye, and a link in that article looks worth reading too. Then a message arrives, and you switch to something else.

Half an hour later, you have more tabs open and no clear memory of the task you started with.

If you have ADHD, or often find your attention pulled between messages, websites, and new ideas, this may feel familiar. You can spend the whole day busy and still struggle to explain where the time went or which tasks you left unfinished.

Tempo gives you a simple place to return to.

It turns your Chrome new tab page into a quiet workspace. Each time you open it, you can see your todos, your current task, and the time you have recorded today.

## Interface tour

Real screenshots of the running interface with fictional demo data. Numbered outlines are documentation annotations.

![Tempo home with five numbered regions](docs/images/tempo-overview.jpg)

| No. | Area | What it does |
| --- | --- | --- |
| 1 | Timer | Name your current task, start timing, and end to save a session. |
| 2 | Todo | Capture things to do; start timing directly from a todo. |
| 3 | Later | Keep links you want to revisit. Version 0.8.0 adds read-only bookmark groups below it (see [Bookmarks](#bookmarks-grouped-from-this-browser)). |
| 4 | Tabs | Find, switch between, and organize open tabs. |
| 5 | Today | See task colors and durations, expand task totals for individual sessions, or open History. |

![Tempo history with month navigation, totals, calendar, and expanded daily records](docs/images/tempo-history.jpg)

| No. | Area | What it does |
| --- | --- | --- |
| 1 | Month navigation | Browse earlier months or return to today. |
| 2 | Monthly summary | See total recorded time, recorded days, and average time per recorded day. |
| 3 | Calendar | Compare daily recorded time by shade; select a date to view its records. |
| 4 | Day details | See a task-colored timeline and task totals. Expand a task, then choose Edit to change a session or delete it. |

## Keep your current task in view

Write down what you want to do and start the timer.

You don't need to decide how long to focus or break the task down perfectly first. It can be “draft the proposal” or simply “finish this article.”

When something pulls your attention away, your task name and elapsed time are still there when you return to a new tab, helping you pick up where you left off.

Click **End** when you finish, and that session becomes part of your daily timeline.

## Give passing thoughts somewhere to go

When you remember something else you need to do, add it to **Todo**.

Save links you want to revisit in **Later**. Your open tabs also appear in one place, making them easier to find and switch between.

Write it down now so you can find it when you come back.

## Bookmarks, grouped from this browser

Below **Later**, **Bookmarks** reads the bookmarks already saved in your current browser and shows them by folder. There is nothing to set up: folders under Bookmarks Bar and Other Bookmarks each become a group, and nested folders appear as `Parent / Child` sub-groups. Empty folders are hidden, and the list refreshes automatically when you add, rename, move, reorder, or remove bookmarks in the browser. Bookmarks not saved inside a folder are listed individually above the groups, the way the browser's own bookmarks bar shows them.

Every folder starts collapsed. Click a folder name (or use the keyboard) to expand or collapse it. Click a bookmark to open it in a new tab, or click **Open all** to open that folder's unique valid links one by one in background tabs without pulling you away from the current page. Long titles are truncated so the sidebar stays tidy.

Bookmarks in Tempo are read-only: Tempo never adds, edits, moves, or deletes bookmarks. **Later** stays separate and unchanged — it still holds up to 8 manual quick links.

## See how your day unfolded

Tempo records completed sessions on a timeline. Separate sessions with the same task name are grouped together. Expand a task to see each session's start time, end time, and duration.

If you start before 9 a.m. or continue after 8 p.m., the timeline extends to include your records.

Forgot to name a task, or left the timer running a little too long? You can edit the record afterward to better reflect what happened.

## Yesterday's records are still here

Open **History** to revisit your records through a monthly calendar.

The shade of each date represents the time recorded that day. Select a date to see its timeline, task totals, and individual sessions.

You can check how much time a task took across several sessions, or simply remind yourself that you did get things done that day.

## Keep it simple

- **Open-ended timing.** Start whenever you're ready and save the session when you finish.
- **Todos.** Keep track of tasks and start a timer directly from a todo.
- **Later.** Save links you want to come back to.
- **Bookmarks.** Read local browser bookmarks grouped by folder; expand a folder or open all its links in background tabs.
- **Tab management.** Find, switch between, and organize open tabs.
- **History.** Review recorded time by month and day.
- **Editable records.** Change names and start or end times. Delete individual sessions in History and undo the deletion before refreshing or leaving the history page.

A warm background, compact layout, and a few task colors keep the information clear and easy to find.

## Your data stays on your device

No account is required. Tasks, todos, and time records are stored locally in your Chrome profile. Tempo does not upload this data to a server.

Tempo requests three permissions: `storage` (your Tempo state), `tabs` (the Tabs panel), and `bookmarks` (read-only access for the Bookmarks panel). Bookmarks are read live from the current browser profile with `chrome.bookmarks.getTree()` each time the page opens; they are **not** copied into Tempo's `AppState` or `chrome.storage.local`, and they are never uploaded. Tempo only reads bookmarks and never modifies them.

Each browser profile manages its own bookmarks. Tempo does not sync bookmarks (or other data) between Chrome and ego lite.

Cross-device sync and built-in backup or restore are not currently available. Uninstalling the extension or clearing its data may erase your records.

## Install

1. Download the [Tempo 0.8.0 installation package](https://github.com/RayWu01/Tempo/raw/refs/heads/main/release/tempo-chrome-extension-0.8.0.zip).
2. Extract it into a folder you plan to keep.
3. Enter `chrome://extensions/` in Chrome's address bar.
4. Turn on **Developer mode** in the upper-right corner.
5. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
6. Open a new tab to start using Tempo.

### Update an existing installation

Replace the files in the original installation folder with the new version, then click **Reload** for Tempo on Chrome's extensions page. Version 0.8.0 adds the read-only `bookmarks` permission; reloading accepts the updated manifest.

Keep the existing extension installed. Uninstalling before updating may erase your records.

## Use Tempo in ego lite

Tempo uses only standard extension APIs (`chrome.bookmarks`, `chrome.tabs`, `chrome.storage.local`, `chrome.runtime`), so it runs in Chromium-based ego lite as well as Chrome. Chrome and ego lite keep separate bookmarks and separate Tempo data; nothing is synchronized between them.

**What was verified (static / local inspection, not GUI testing):**

- The installed ego lite app (framework 0.6.5.39 and 0.6.6.32) contains Chromium's standard extension subsystem: manifest V3 validation, `chrome://extensions` WebUI with **Load unpacked** (`developerPrivate.loadUnpacked`), the `chrome.bookmarks` API (`getTree`, `onCreated`, `onRemoved`, `onChanged`, `onMoved`, `onChildrenReordered`, `onImportEnded`), and the `chrome_url_overrides` machinery (`extension_url_overrides.cc` / `extension_url_overrides_registrar.cc`).
- The ego lite profile at `~/Library/Application Support/Citro Labs/ego lite` already has standard MV3 extensions installed, and its preferences contain an active `extensions.chrome_url_overrides.newtab` entry registered by a previously loaded unpacked extension. That indicates unpacked MV3 loading and new-tab override registration are supported by the browser build.
- **Not yet GUI-verified:** we did not launch or modify ego lite's profile, windows, or bookmarks, so confirm on screen that Tempo actually replaces ego lite's new tab page on your setup.

**Load in ego lite:**

1. Extract the Tempo 0.8.0 zip to a folder you want to keep.
2. In ego lite, open its extensions page (enter `chrome://extensions` in the address bar, or use the browser's Extensions entry).
3. Turn on **Developer mode**, click **Load unpacked**, and select the extracted folder containing `manifest.json`.
4. Open a new tab to check whether Tempo takes over the new tab page.

**Fallback if ego lite does not let Tempo replace the new tab page:**

Pin Tempo to the toolbar and click its icon. Tempo's toolbar click handler opens the same Tempo page in a regular tab (`chrome-extension://…/index.html`), where timer, todos, Later, Bookmarks, Tabs, and History all work the same way. You can also bookmark or set that page as a startup page if you prefer. Keep Tempo installed in ego lite to preserve its local records.

## Local development

Clone this repository and open its directory. Node.js and npm are required.

```bash
npm install
npm run dev
```

The development extension is written to `dist-dev/` and requires the dev server to stay running. Load that directory from Chrome's extensions page to test the extension.

Build a version for daily use, then load the generated `dist/` directory in Chrome.

```bash
npm run build
```

Development mode does not overwrite `dist/`.

### Standalone interface preview

```bash
npm run dev:preview
```

Open `http://127.0.0.1:4173/` to try the interface with simulated data. Preview records are separate from the installed extension's data.

### Run tests

Build before the first test run. Some tests check the production output.

```bash
npm run build
npm test
```
