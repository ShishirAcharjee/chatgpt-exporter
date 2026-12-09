CHATGPT EXPORTER - save a whole ChatGPT chat as HTML, PDF or Markdown

INSTALL (Chrome or Brave)
1. Unzip this folder somewhere permanent (e.g. Documents).
2. Go to chrome://extensions (Brave: brave://extensions) and turn on Developer mode.
3. Click "Load unpacked" and choose the unzipped chatgpt-exporter folder
   (the one that contains manifest.json).
4. Reload your ChatGPT tabs.

USE
1. Open the chat you want to export.
2. Click the extension icon -> "Export this chat".
3. A preview tab opens. Tick what to include:
     Images  - photos you uploaded, images GPT generated, charts from code runs
     Files   - files you attached and files GPT created (spreadsheets, PDFs, ...)
     Times   - when each message was sent
     Reasoning - GPT's "thinking" summaries (off by default)
     Code runs & tool output - code GPT ran and its results (off by default)
4. Click one of:
     Download HTML     - one file, opens in any browser, works offline,
                         formulas/tables/images included. Closest to the original.
     Save as PDF       - opens the print window; choose "Save as PDF".
     Download Markdown - .md file (a .zip with an images folder if the chat has images).
                         Formulas become $...$ / $$...$$ for Obsidian, Notion, Typora etc.

WHAT'S INCLUDED
- Every message, including older ones ChatGPT hasn't loaded yet
- Formulas (rendered with KaTeX, like ChatGPT), tables, code blocks, headings, lists
- Images: your uploads, generated images (DALL-E / image generation), charts and plots
  from code runs, and image strips from web-search answers (these stay links to the web)
- Canvases (ChatGPT's saved final version)
- Files you attached and files GPT created (e.g. "Download the spreadsheet" links).
  HTML: built into the file, click a file name to save it. Markdown: a files/ folder
  in the zip. PDF: names only.
  Files GPT made with code are kept by ChatGPT only for a while (often about an hour);
  older ones show "file not included: expired". Ask GPT to re-create them, then export.

INTERACTIVE WIDGETS
Many ChatGPT answers contain interactive widgets (progress cards, sliders, step-by-step
diagrams, calculators, quizzes). With "Interactive widgets" ticked (the default):
- HTML: the widgets keep working in the file - drag sliders, click Next/Previous,
  answer quizzes - with no internet needed.
- PDF: the widgets are drawn as they look (diagrams, current values), not as text.
- Markdown: ChatGPT's own text version of the answer (a .md file can't run widgets).
Pictures ChatGPT found for an answer, and its charts, are included too (pictures are
saved into the file; if one can't be saved it stays a web link).
Buttons that would continue the chat inside ChatGPT (e.g. "Continue to Part 4") only
show a note in the exported file.
Untick "Interactive widgets" to get ChatGPT's plain text version everywhere.

WARNINGS
If something in a chat isn't understood or can't be downloaded, a panel appears under
the toolbar listing what and why:
  red    - the chat couldn't be exported (e.g. ChatGPT changed how chats are loaded)
  yellow - parts weren't understood; the extension probably needs an update
  grey   - normal limits (e.g. code-run files ChatGPT has already deleted)
The same warnings are written at the top of the exported HTML/PDF, and any interactive
answer that couldn't be shown says so and falls back to ChatGPT's text version.
When you see a yellow or red warning: click "Raw data (.json)" and send that file with a
screenshot of the original chat to get the extension updated.

NOT INCLUDED
- Other versions of edited/regenerated messages (only the one currently shown)
- Internal images GPT looked at behind the scenes (e.g. pages of a PDF you uploaded)
- Web-search citation markers
- Single files bigger than 40 MB

PRIVACY
Chrome asks for access to images.openai.com on install: that is only used to save
copies of the pictures ChatGPT showed in the chat into your export.
The chat is read from ChatGPT with your existing sign-in, inside your browser.
Nothing is sent anywhere else. Exported HTML files only contain a script when the chat
has interactive widgets (the small widget player plus KaTeX), and the file forbids
itself from contacting any server.

"Raw data (.json)" saves the chat exactly as ChatGPT stores it - handy for bug reports.

Libraries included: marked (MIT), KaTeX (MIT), JSZip (MIT) - see vendor/.
