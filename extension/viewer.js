// Sandboxed preview: shows exactly the HTML file that will be downloaded, with its interactive
// widgets running. (Chrome doesn't let the export page itself run that code, so it lives here.)
const frame = document.getElementById("f");
let keepScroll = 0;

window.addEventListener("message", (e) => {
  // Problems reported by the widget player inside the preview: pass them on to the export page.
  if (e.source === frame.contentWindow && e.data && e.data.type === "cx-dil-issues") {
    window.parent.postMessage(e.data, "*");
    return;
  }
  if (e.source !== window.parent || !e.data) return;
  const m = e.data;
  if (m.type === "show") {
    try {
      keepScroll = m.keepScroll ? frame.contentWindow.scrollY : 0;
    } catch {
      keepScroll = 0;
    }
    frame.srcdoc = m.html;
  } else if (m.type === "print") {
    try {
      frame.contentWindow.focus();
      frame.contentWindow.print();
    } catch (err) {
      window.parent.postMessage({ type: "viewer-error", error: String((err && err.message) || err) }, "*");
    }
  }
});

frame.addEventListener("load", () => {
  try {
    if (keepScroll) frame.contentWindow.scrollTo(0, keepScroll);
  } catch {}
  window.parent.postMessage({ type: "viewer-loaded" }, "*");
});

window.parent.postMessage({ type: "viewer-ready" }, "*");
