# Changelog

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
