<div align="center">

<img src="extension/icons/icon128.png" width="96" alt="ChatGPT Exporter icon">

# ChatGPT Exporter

Save a whole ChatGPT chat as **HTML**, **PDF** or **Markdown**. The export keeps formulas, tables, code, images, files, canvases and **interactive widgets that still work**.

[![Download](https://img.shields.io/badge/⬇%20Download-chatgpt--exporter.zip-10a37f?style=for-the-badge)](https://github.com/ShishirAcharjee/chatgpt-exporter/raw/main/download/chatgpt-exporter.zip)

[![Version](https://img.shields.io/badge/version-1.4.2-10a37f)](CHANGELOG.md)
![Chrome](https://img.shields.io/badge/Chrome%20%7C%20Edge%20%7C%20Brave-Manifest%20V3-4285F4)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

</div>

---

![The export page with options, warnings panel and preview](docs/export-page.png)

## Contents

- [Features](#features)
- [Install](#install)
- [How to use](#how-to-use)
- [Options](#options)
- [Warnings](#warnings)
- [Limitations](#limitations)
- [Privacy](#privacy)
- [Troubleshooting](#troubleshooting)
- [Updating](#updating)
- [Reporting a problem](#reporting-a-problem)
- [For developers](#for-developers)

## Features

- **The whole chat**, including older messages that ChatGPT hasn't loaded on screen yet.
- **Formulas** drawn with KaTeX, just like in ChatGPT. Also tables, code blocks, headings and lists.
- **Images**:
  - photos you uploaded
  - images ChatGPT generated
  - charts and plots from code runs
  - pictures ChatGPT found on the web
- **Files**: files you attached and files ChatGPT created (spreadsheets, PDFs, …).
  - In the HTML file they are built in: click a file name to save it.
  - The Markdown zip has them in a `files/` folder.
- **Canvases**, in the final version ChatGPT saved.
- **Interactive widgets**: sliders, *Next/Previous* step diagrams, quizzes, calculators and charts **keep working** in the exported HTML, even offline.
- **One self-contained file**. The HTML export needs no internet and no extension to open. It works in any browser, on any device.
- **Warnings** tell you clearly if any part of a chat couldn't be exported, and why.

![An interactive widget working inside the exported HTML file](docs/interactive-widget.png)

## Install

The extension is not in the Chrome Web Store, so you load it yourself. It takes about a minute.

1. **Download** [`chatgpt-exporter.zip`](https://github.com/ShishirAcharjee/chatgpt-exporter/raw/main/download/chatgpt-exporter.zip) with the green button above.
2. **Unzip it** into a folder you will keep, e.g. `Documents/chatgpt-exporter`.
   > Don't delete or move this folder later. Chrome loads the extension from it.
3. Open the extensions page:
   - Chrome: type `chrome://extensions` in the address bar
   - Edge: `edge://extensions`
   - Brave: `brave://extensions`
4. Turn on **Developer mode** (switch in the top-right corner; in Edge it's in the left sidebar).
5. Click **Load unpacked** and choose the unzipped `chatgpt-exporter` folder, the one that contains `manifest.json`.
6. *(Optional)* Click the puzzle-piece icon 🧩 in the toolbar and **pin** ChatGPT Exporter so its icon is always visible.
7. **Reload** any ChatGPT tabs that were already open.

> Chrome may show a banner saying *"Disable developer mode extensions"* when it starts. That's normal for extensions you load yourself. Click **✕** or *Keep*, not *Disable*.

## How to use

1. Open the chat you want to save on [chatgpt.com](https://chatgpt.com).
2. Click the **ChatGPT Exporter** icon and then **Export this chat**.
3. A new tab opens with a **preview** of the whole chat. Wait while the status line shows its progress ("Reading the chat…"). Big chats with many images can take a few seconds.
4. Tick the [options](#options) you want. The preview updates right away.
5. Click one of:

| Button | What you get |
|---|---|
| **Download HTML** | One `.html` file that opens in any browser and works offline. It is the closest copy of the original, and the widgets keep working. |
| **Save as PDF** | Opens the print window. Choose **Save as PDF** as the printer. Widgets appear as they look on screen. |
| **Download Markdown** | A `.md` file, or a `.zip` with `images/` and `files/` folders if the chat has any. Formulas are written as `$…$` / `$$…$$`, which works in Obsidian, Notion, Typora and others. |
| **Raw data (.json)** | ChatGPT's raw data for the chat. You only need this to [report a problem](#reporting-a-problem). |

## Options

| Option | Default | What it does |
|---|:-:|---|
| **Images** | ✅ | Uploaded photos, generated images, charts from code runs and web pictures |
| **Files** | ✅ | Attached files and files ChatGPT created |
| **Interactive widgets** | ✅ | Keeps widgets working. Untick it to get ChatGPT's plain text version of those answers instead |
| **Times** | ✅ | When each message was sent |
| **Reasoning** | ⬜ | ChatGPT's "thinking" summaries |
| **Code runs & tool output** | ⬜ | The code ChatGPT ran and its results |

## Warnings

If any part of the chat couldn't be understood or downloaded, a panel appears under the toolbar. It lists what went wrong and why:

| Colour | Meaning |
|---|---|
| 🔴 **Red** | The chat couldn't be exported at all. ChatGPT has probably changed how chats are loaded. |
| 🟡 **Yellow** | Parts of the chat weren't understood. The extension probably needs an [update](#updating). |
| ⚪ **Grey** | A normal limitation, e.g. a file ChatGPT has already deleted. Nothing to fix. |

The same warnings are written at the top of the exported HTML/PDF. If an interactive answer can't be shown, the export says so and shows ChatGPT's text version instead. You never silently lose content.

## Limitations

- **Files created by code runs expire.** ChatGPT keeps them only for a while, often about an hour. Older ones show *"file not included: expired"*. Ask ChatGPT to create the file again, then export.
- **Buttons that continue the chat** inside ChatGPT (e.g. *"Continue to Part 4"*) show only a note in the export. There is no ChatGPT to talk to in an offline file.
- **PDF** shows widgets as pictures, and files only by name.
- **Markdown** can't run widgets, so it uses ChatGPT's own text version of those answers.
- Only **Chromium browsers** are supported: Chrome, Edge, Brave, Opera, Vivaldi, Arc. Firefox and Safari are not.
- This extension reads ChatGPT's own (unofficial) web data. When ChatGPT changes it, the extension may need an update. The [warnings](#warnings) will tell you when that happens.

## Privacy

- Everything happens **in your browser**. The extension has no server, no analytics and no tracking.
- It reads the chat using your own logged-in ChatGPT session, the same way the ChatGPT page does.
- Its only other connection is to download images from `images.openai.com` so they can be saved inside the file.
- It asks for the minimum permissions: `activeTab`, which works only when you click the icon, and `images.openai.com` for images.
- Exported files contain your whole chat. Share them only with people you'd share the chat with.

## Troubleshooting

<details>
<summary><b>"Open a ChatGPT chat, then click this button again" or "Couldn't reach the ChatGPT tab"</b></summary>

Reload the ChatGPT tab (F5) and try again. This is always needed right after installing or updating the extension. Make sure the address looks like `chatgpt.com/c/…`, i.e. you have a chat open, not the home page.
</details>

<details>
<summary><b>Red warning: "Couldn't read the chat"</b></summary>

Make sure you're logged in to ChatGPT and the chat opens normally. If it still fails, ChatGPT has changed something and the extension needs an update. See [Reporting a problem](#reporting-a-problem).
</details>

<details>
<summary><b>Some images or files are missing</b></summary>

Look at the warnings panel, which names each missing item and the reason. Files from code runs expire after a while: ask ChatGPT to create them again and export again.
</details>

<details>
<summary><b>The extension disappeared or says "corrupted"</b></summary>

The unzipped folder was moved or deleted. Unzip again into a permanent place and repeat **Load unpacked**.
</details>

<details>
<summary><b>The PDF has blank pages or cut-off widgets</b></summary>

In the print window, open *More settings* and turn on **Background graphics**. Leave the scale at *Default*.
</details>

## Updating

1. Download the newest [`chatgpt-exporter.zip`](https://github.com/ShishirAcharjee/chatgpt-exporter/raw/main/download/chatgpt-exporter.zip).
2. Unzip it **over your old folder**, replacing the files.
3. Open `chrome://extensions` and click the **↻ reload** button on ChatGPT Exporter.
4. Reload your ChatGPT tabs.

All changes are listed in the [changelog](CHANGELOG.md).

## Reporting a problem

If you see a **yellow** or **red** warning, or something looks different from the original chat:

1. Click **Raw data (.json)** on the export page.
2. Take a screenshot of the part of the original chat that's wrong.
3. Open an [issue](https://github.com/ShishirAcharjee/chatgpt-exporter/issues) and include the warning text and the screenshot.

> ⚠️ The raw data file contains your **whole chat**. Attach it only if you're comfortable sharing it, or try to reproduce the problem in a new chat with nothing private in it.

## For developers

```
extension/          the extension itself (load this folder unpacked)
  manifest.json
  page.js           runs on chatgpt.com, reads the chat through ChatGPT's web API
  content.js        bridge between the page and the extension
  popup.html/js     the toolbar popup
  export.html/js    the export page: options, warnings, downloads
  render.js         turns ChatGPT's data into HTML / Markdown, finds problems
  dil-player.js     small runtime that brings ChatGPT's interactive widgets back to life
  charts.js         draws charts as SVG
  icons.js          the Lucide icon set the widgets use (built by scripts/build-icons.py)
  viewer.html/js    sandboxed preview (widgets need eval, which extension pages forbid)
  chat.css          styles of the exported file
  vendor/           marked, KaTeX, JSZip (with their licenses)
tests/e2e.test.js   end-to-end test with a demo chat (no real ChatGPT needed)
download/           the ready-to-install zip the Download button points to
scripts/build-zip.sh  rebuilds download/chatgpt-exporter.zip
scripts/build-icons.py  rebuilds extension/icons.js from the lucide-static npm package
```

Run the end-to-end test. It loads the extension in Chromium, serves a fake ChatGPT with a demo chat and checks the preview, the warnings and the HTML/Markdown downloads:

```bash
npm install
```

```bash
npx playwright install chromium
```

```bash
npm test
```

`npm run screenshots` also regenerates the pictures in `docs/`.

After changing the extension, rebuild the download zip and commit it:

```bash
npm run zip
```

## License

[MIT](LICENSE). Bundled libraries keep their own licenses: [marked](extension/vendor/LICENSE-marked.md), [KaTeX](extension/vendor/LICENSE-katex.txt), [JSZip](extension/vendor/LICENSE-jszip.md), [Lucide icons](extension/vendor/LICENSE-lucide.txt).

This project is not affiliated with, endorsed by or connected to OpenAI. "ChatGPT" is a trademark of OpenAI.
