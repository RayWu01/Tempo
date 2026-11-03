# Tempo

**English** | [简体中文](README.zh-CN.md)

**[Download Tempo 0.7.0 for Chrome (.zip)](https://github.com/RayWu01/Tempo/raw/refs/heads/main/release/tempo-chrome-extension-0.7.0.zip)** · [Installation steps](#install)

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
| 3 | Later | Keep links you want to revisit. |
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
- **Tab management.** Find, switch between, and organize open tabs.
- **History.** Review recorded time by month and day.
- **Editable records.** Change names and start or end times. Delete individual sessions in History and undo the deletion before refreshing or leaving the history page.

A warm background, compact layout, and a few task colors keep the information clear and easy to find.

## Your data stays on your device

No account is required. Tasks, todos, and time records are stored locally in your current Chrome profile. Tempo does not upload this data to a server.

Cross-device sync and built-in backup or restore are not currently available. Uninstalling the extension or clearing its data may erase your records.

## Install

1. Download the [Tempo 0.7.0 installation package](https://github.com/RayWu01/Tempo/raw/refs/heads/main/release/tempo-chrome-extension-0.7.0.zip).
2. Extract it into a folder you plan to keep.
3. Enter `chrome://extensions/` in Chrome's address bar.
4. Turn on **Developer mode** in the upper-right corner.
5. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
6. Open a new tab to start using Tempo.

### Update an existing installation

Replace the files in the original installation folder with the new version, then click **Reload** for Tempo on Chrome's extensions page.

Keep the existing extension installed. Uninstalling before updating may erase your records.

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
