# Changelog

## 1.4.3
- ChatGPT's **AsyncImageGroup** component: picture strips and "bento" collages of web pictures are shown (and saved into the file).
- Pictures ChatGPT searched for but didn't find itself are no longer reported as missing (nothing is lost).
- Markdown and the plain-text version (widgets off) keep ChatGPT's highlighted names, links ("Google Play", "App Store") and source citations; before, these hidden markers were dropped together with their text.

## 1.4.2
- ChatGPT's **Cite** component: the grey source pills after a sentence ("PyTorch main documentation +1") are shown and link to the source; hover lists all sources.
- ChatGPT's **Entity** component: highlighted terms (e.g. "MNIST") are shown with a dotted underline and their short description on hover.

## 1.4.1
- **All of ChatGPT's icons.** Interactive answers can use any icon of the Lucide set (about 2,500 names), not only the ~50 drawn by hand before. Only the icons a chat uses go into the exported file.
- ChatGPT's **Link** component works: download links to files GPT made (e.g. "Download the complete Python source code") are built into the file, web links open in a new tab.
- Components this version doesn't know yet are shown in a simpler form (their text or link) instead of being left out.
- Larger icon sizes (2xl, 3xl, 4xl).

## 1.4.0
- **Warnings.** If part of a chat can't be understood or downloaded, a panel lists what and why (red: export failed; yellow: the extension probably needs an update; grey: normal limitation). The same warnings are written at the top of the exported HTML/PDF.
- Interactive answers that can't be drawn fall back to ChatGPT's text version, with a note.
- A backup way of loading the chat is used if the main one stops working.
- New **Raw data (.json)** button for reporting problems.

## 1.3.1
- Pictures ChatGPT found on the web (image strips) are saved into the file.
- Charts in answers are drawn as SVG.
- Clickable cards and cells in widgets work.

## 1.3.0
- **Interactive widgets keep working** in the exported HTML (sliders, step-by-step diagrams, quizzes, calculators), with no internet needed.
- Sandboxed preview of the export.

## 1.2.0
- Images: uploads, generated images and charts from code runs are saved into the file.
- Files: attached files and files ChatGPT created are built into the HTML / added to the Markdown zip.
- Canvases are included.
- Loads the whole chat, including older messages not yet shown on screen.
