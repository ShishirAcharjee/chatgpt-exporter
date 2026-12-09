(() => {
  const $ = (id) => document.getElementById(id);
  const tabId = Number(new URLSearchParams(location.search).get("tab"));
  let data = null;
  const cssCache = {};

  function status(text, isError) {
    $("status").textContent = text;
    $("status").classList.toggle("err", !!isError);
  }

  function opts() {
    return {
      notes: warnings()
        .filter((w) => w.level !== "info" && w.inFile !== false)
        .map((w) => w.text),
      images: $("optImages").checked,
      widgets: $("optWidgets").checked,
      files: $("optFiles").checked,
      timestamps: $("optTimestamps").checked,
      reasoning: $("optReasoning").checked,
      tools: $("optTools").checked,
    };
  }

  function baseName() {
    const t = (data && data.title) || "ChatGPT chat";
    const clean = t.replace(/[^\p{L}\p{N} ._-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80);
    return clean || "ChatGPT chat";
  }

  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async function cssText(path) {
    if (!cssCache[path]) cssCache[path] = await fetch(chrome.runtime.getURL(path)).then((r) => r.text());
    return cssCache[path];
  }

  // The icons the chat's interactive answers may use (any word in their code that names an icon),
  // so the file carries only those instead of all ~2,500.
  function iconSubset(body) {
    const lib = window.CX_ICONS || {};
    const alias = window.CX_ICON_ALIASES || {};
    const icons = {};
    const aliases = {};
    const re = /<script type="application\/json" class="dil-data"[^>]*>([\s\S]*?)<\/script>/g;
    for (const m of body.matchAll(re)) {
      for (const w of m[1].matchAll(/[a-z][a-z0-9]*(?:-[a-z0-9]+)*/g)) {
        for (const name of [w[0], w[0].replace(/-(filled|fill|solid)$/, "")]) {
          if (lib[name]) icons[name] = lib[name];
          else if (alias[name] && lib[alias[name]]) (aliases[name] = alias[name]), (icons[alias[name]] = lib[alias[name]]);
        }
      }
    }
    return `window.CX_ICONS=${JSON.stringify(icons)};window.CX_ICON_ALIASES=${JSON.stringify(aliases)};`;
  }

  // The complete stand-alone HTML file. Used for the download AND the preview, so they always match.
  // Interactive answers get a small offline player; the file is blocked from contacting any server.
  async function buildHtml() {
    const out = CX_RENDER.toHTML(data, opts());
    const live = out.widgets > 0;
    const [katexCss, chatCss, katexJs, charts, player] = await Promise.all([
      cssText("vendor/katex-inline.css"),
      cssText("chat.css"),
      live ? cssText("vendor/katex.min.js") : "",
      live ? cssText("charts.js") : "",
      live ? cssText("dil-player.js") : "",
    ]);
    const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const js = (s) => s.replace(/<\/(script)/gi, "<\\/$1");
    const csp = `default-src 'none'; ${live ? "script-src 'unsafe-inline' 'unsafe-eval'" : "script-src 'none'"}; style-src 'unsafe-inline'; img-src data: https: blob:; font-src data:; media-src data:`;
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(out.title)}</title>
<style>${katexCss}</style>
<style>body{margin:0;background:#fff}${chatCss}</style>
</head>
<body>
<main class="cx-doc">
${out.body}
</main>
${live ? `<script>${js(katexJs)}</script>\n<script>${js(charts)}</script>\n<script>${js(iconSubset(out.body))}</script>\n<script>${js(player)}</script>` : ""}
</body>
</html>`;
  }

  // ---------- preview (sandboxed frame, so interactive widgets can run) ----------
  const view = $("view");
  let viewerReady = false;
  let shown = false;
  let pendingHtml = null;
  function showInViewer(html) {
    pendingHtml = html;
    if (!viewerReady) return;
    view.contentWindow.postMessage({ type: "show", html, keepScroll: shown }, "*");
    shown = true;
    pendingHtml = null;
  }
  window.addEventListener("message", (e) => {
    if (e.source !== view.contentWindow || !e.data) return;
    if (e.data.type === "viewer-ready") {
      viewerReady = true;
      if (pendingHtml) showInViewer(pendingHtml);
    } else if (e.data.type === "viewer-error") {
      status("Preview problem: " + e.data.error, true);
    } else if (e.data.type === "cx-dil-issues") {
      runtimeIssues = Array.isArray(e.data.issues) ? e.data.issues : [];
      showWarnings();
    }
  });

  let renderSeq = 0;
  async function render() {
    if (!data) return;
    const seq = ++renderSeq;
    let html;
    try {
      html = await buildHtml();
    } catch (e) {
      console.error(e);
      setProblem("render", { level: "error", update: true, text: "The export couldn't be built (" + (e.message || e) + ")." });
      return;
    }
    runtimeIssues = []; // the preview reports again for the new version
    showWarnings();
    if (seq !== renderSeq) return;
    showInViewer(html);
    document.title = baseName(); // becomes the default PDF file name
  }

  // ---------- warnings ----------
  // Everything that may make the export incomplete, shown in a panel under the toolbar.
  let dataWarnings = [];
  let runtimeIssues = [];
  const problems = {};
  let warnHidden = false;
  function setProblem(key, w) {
    if (w) problems[key] = w;
    else delete problems[key];
    showWarnings();
  }
  const NAMES = (arr, n = 4) => arr.slice(0, n).join(", ") + (arr.length > n ? ` and ${arr.length - n} more` : "");
  function assetWarnings() {
    const out = [];
    const expired = assetFailures.filter((a) => a.kind === "sandbox" && /expired/i.test(a.error || ""));
    const broken = assetFailures.filter((a) => a.kind !== "remote" && !expired.includes(a));
    const remote = assetFailures.filter((a) => a.kind === "remote");
    if (broken.length) {
      const imgs = broken.filter((a) => a.kind === "image").length;
      const files = broken.length - imgs;
      const what = [imgs ? `${imgs} image${imgs > 1 ? "s" : ""}` : "", files ? `${files} file${files > 1 ? "s" : ""}` : ""].filter(Boolean).join(" and ");
      const names = broken.filter((a) => a.name).map((a) => a.name);
      const why = [...new Set(broken.map((a) => a.error).filter(Boolean))].slice(0, 2).join("; ");
      out.push({ level: "warn", update: true, text: `${what} couldn't be downloaded${names.length ? ": " + NAMES(names) : ""}${why ? ` (${why})` : ""}. If reloading the ChatGPT tab doesn't help, ChatGPT may have changed how it serves files.` });
    }
    if (expired.length) out.push({ level: "warn", update: false, text: `${expired.length} file${expired.length > 1 ? "s" : ""} GPT made with code ha${expired.length > 1 ? "ve" : "s"} expired on ChatGPT's side (normal after a while): ${NAMES(expired.map((a) => a.name))}. Ask GPT in the chat to make ${expired.length > 1 ? "them" : "it"} again, then export.` });
    if (remote.length) out.push({ level: "info", update: false, inFile: false, text: `${remote.length} web picture${remote.length > 1 ? "s" : ""} couldn't be saved into the file and will load from the internet instead.` });
    return out;
  }
  function runtimeWarnings() {
    const by = {};
    for (const it of runtimeIssues) (by[it.kind] = by[it.kind] || []).push(it);
    const det = (k) => NAMES([...new Set((by[k] || []).map((i) => i.detail).filter(Boolean))], 3);
    const n = (k) => (by[k] || []).reduce((a, i) => a + i.count, 0);
    const out = [];
    if (by["start-failed"] || by["draw-failed"]) out.push({ level: "warn", update: true, text: `${n("start-failed") + n("draw-failed")} interactive answer(s) couldn't be drawn, so ChatGPT's text version is used for them${det("start-failed") || det("draw-failed") ? ` (${det("start-failed") || det("draw-failed")})` : ""}.` });
    if (by["update-failed"] || by["action-failed"] || by["part-failed"]) out.push({ level: "warn", update: true, text: `Some interactive controls failed when used (${det("update-failed") || det("action-failed") || det("part-failed")}).` });
    if (by["widget-missing"] || by["image-missing"]) out.push({ level: "warn", update: true, text: `Some pictures or embedded parts of interactive answers weren't found in the chat data${det("image-missing") ? `: ${det("image-missing")}` : ""}.` });
    if (by["unknown-chart"]) out.push({ level: "warn", update: true, text: `A chart type isn't supported yet (${det("unknown-chart")}); its data is shown instead.` });
    if (by["unknown-api"]) out.push({ level: "warn", update: true, text: `Interactive answers use features this version doesn't have (${det("unknown-api")}).` });
    if (by["unknown-icon"]) {
      const already = dataWarnings.find((w) => /icons aren't available/.test(w.text));
      const names = [...new Set(by["unknown-icon"].map((i) => i.detail))].filter((x) => !(already && already.text.includes(x)));
      if (names.length) out.push({ level: "info", update: true, text: `A few icons aren't available and are left out: ${NAMES(names)}.` });
    }
    return out;
  }
  function warnings() {
    if (!data) return Object.values(problems);
    return [...Object.values(problems), ...dataWarnings, ...assetWarnings(), ...(opts_widgetsOn() ? runtimeWarnings() : [])];
  }
  const opts_widgetsOn = () => $("optWidgets").checked;
  function showWarnings() {
    const list = warnings();
    const serious = list.filter((w) => w.level !== "info");
    const box = $("warn");
    if (!serious.length || warnHidden) {
      box.hidden = true;
      return;
    }
    const hasErr = list.some((w) => w.level === "error");
    const needsUpdate = serious.some((w) => w.update);
    box.className = hasErr ? "err" : needsUpdate ? "" : "mild";
    $("warnTitle").textContent = hasErr
      ? "This chat couldn't be exported properly."
      : needsUpdate
      ? "Some parts of this chat weren't understood, so the export may be incomplete."
      : "Some parts couldn't be included.";
    $("warnSub").textContent = needsUpdate ? "ChatGPT may have changed something; the extension may need an update." : "";
    $("warnList").innerHTML = "";
    for (const w of list) {
      const li = document.createElement("li");
      const tag = document.createElement("span");
      tag.className = "lvl";
      tag.textContent = w.level === "error" ? "Error" : w.level === "warn" ? "Warning" : "Note";
      li.append(tag, document.createTextNode(w.text));
      $("warnList").appendChild(li);
    }
    $("warnHelp").hidden = !needsUpdate;
    box.hidden = false;
  }
  $("warnClose").addEventListener("click", () => {
    warnHidden = true;
    showWarnings();
  });

  // ---------- exports ----------
  async function exportHtml() {
    const html = await buildHtml();
    download(new Blob([html], { type: "text/html" }), baseName() + ".html");
    status("HTML downloaded.");
  }

  function exportPdf() {
    status("In the print window, choose “Save as PDF” as the destination.");
    if (viewerReady) view.contentWindow.postMessage({ type: "print" }, "*");
  }

  function safeFileName(name, used) {
    let n = String(name || "file").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").trim().slice(0, 120) || "file";
    const dot = n.lastIndexOf(".");
    const stem = dot > 0 ? n.slice(0, dot) : n;
    const ext = dot > 0 ? n.slice(dot) : "";
    let i = 1;
    while (used.has(n.toLowerCase())) n = `${stem} (${++i})${ext}`;
    used.add(n.toLowerCase());
    return n;
  }

  async function exportMarkdown() {
    const o = opts();
    const images = (o.images && data.images) || {};
    const ptrs = Object.keys(images);
    const files = o.files ? Object.entries(data.files || {}).filter(([, f]) => f && f.dataUrl) : [];
    if (!ptrs.length && !files.length) {
      const md = CX_RENDER.toMarkdown(data, { ...o, images: false, files: false }, null, null);
      download(new Blob([md], { type: "text/markdown" }), baseName() + ".md");
      status("Markdown downloaded.");
      return;
    }
    // Markdown + images folder in a zip
    const zip = new JSZip();
    const names = {};
    let n = 0;
    for (const ptr of ptrs) {
      const m = /^data:([^;]+);base64,(.*)$/.exec(images[ptr]);
      if (!m) continue;
      const ext = (m[1].split("/")[1] || "png").replace("jpeg", "jpg").replace(/[^a-z0-9]/gi, "");
      const name = `images/image-${String(++n).padStart(3, "0")}.${ext}`;
      zip.file(name, m[2], { base64: true });
      names[ptr] = name;
    }
    const fileNames = {};
    const used = new Set();
    for (const [key, f] of files) {
      const m = /^data:[^,]*;base64,(.*)$/.exec(f.dataUrl);
      if (!m) continue;
      const name = "files/" + safeFileName(f.name, used);
      zip.file(name, m[1], { base64: true });
      fileNames[key] = name;
    }
    const md = CX_RENDER.toMarkdown(data, o, (ptr) => names[ptr] || null, (key) => fileNames[key] || null);
    zip.file(baseName() + ".md", md);
    status("Building zip…");
    const blob = await zip.generateAsync({ type: "blob" });
    download(blob, baseName() + " (markdown).zip");
    status("Markdown + images/files downloaded as a zip.");
  }

  function exportRaw() {
    const { images, files, ...raw } = data;
    download(new Blob([JSON.stringify(raw, null, 1)], { type: "application/json" }), baseName() + " (raw).json");
    status("Raw chat data downloaded (text only, no images or files).");
  }

  function wrap(fn) {
    return async () => {
      try {
        await fn();
      } catch (e) {
        status("Export failed: " + (e.message || e), true);
      }
    };
  }

  // ---------- loading ----------
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === "cx-progress") status(msg.text);
  });

  function send(msg) {
    return new Promise((resolve, reject) => {
      chrome.tabs.sendMessage(tabId, msg, (res) => {
        if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
        else resolve(res);
      });
    });
  }

  async function load() {
    if (!tabId) {
      status("Open this from the extension button on a ChatGPT chat.", true);
      return;
    }
    try {
      const ping = await send({ type: "cx-ping" });
      if (ping && !ping.inChat && /\/c\//.test(String(ping.url || ""))) {
        setProblem("load", { level: "error", update: true, text: "This looks like a chat, but its address has an unexpected form." });
      }
      if (!ping || !ping.inChat) {
        status("That tab isn't showing a chat. Open a chat and try again.", true);
        return;
      }
    } catch {
      status("Couldn't reach the ChatGPT tab. Reload it (F5) and try again.", true);
      return;
    }
    status("Reading the chat…");
    const res = await send({ type: "cx-export", opts: {} }).catch((e) => ({ ok: false, error: e.message }));
    if (!res || !res.ok) {
      const why = (res && res.error) || "unknown error";
      status("Couldn't read the chat.", true);
      setProblem("load", {
        level: "error",
        update: !/401|403|sign/i.test(why),
        text: `Couldn't read the chat (${why}). Reload the ChatGPT tab (F5), make sure you're signed in, and try again.` + (/401|403/.test(why) ? "" : " If it still fails, ChatGPT has probably changed how chats are loaded and the extension needs an update."),
      });
      return;
    }
    data = res.data;
    data.images = data.images || {};
    data.files = data.files || {};
    try {
      dataWarnings = CX_RENDER.diagnose(data);
    } catch (e) {
      dataWarnings = [{ level: "warn", update: true, text: "The chat couldn't be fully checked (" + (e.message || e) + ")." }];
    }
    if (data.via === "older-route") dataWarnings.push({ level: "info", update: true, inFile: false, text: "ChatGPT's usual way of loading chats didn't work, so an older one was used." });
    showWarnings();
    await render();
    await loadAssets();
    await render();
    const imgs = Object.keys(data.images).length;
    const fileList = Object.values(data.files);
    const filesOk = fileList.filter((f) => f.dataUrl).length;
    const failed = assetFailures.filter((a) => a.kind !== "remote").length;
    status(
      `Ready · ${imgs} image${imgs === 1 ? "" : "s"} · ${filesOk} file${filesOk === 1 ? "" : "s"}` +
        (failed ? ` · ${failed} couldn't be downloaded (see the warnings)` : "") +
        (data.complete === false ? " · chat too long, recent part only" : "")
    );
    if (failed) console.warn("ChatGPT Exporter: not downloaded:", assetFailures);
    showWarnings();
    for (const id of ["btnHtml", "btnPdf", "btnMd", "btnRaw"]) $(id).disabled = false;
  }

  // Images on ChatGPT's own image server (search results, picked photos): fetched directly.
  async function fetchRemote(url) {
    try {
      const r = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const blob = await r.blob();
      if (blob.size > 15 * 1048576) throw new Error("too big");
      const dataUrl = await new Promise((res, rej) => {
        const fr = new FileReader();
        fr.onload = () => res(fr.result);
        fr.onerror = () => rej(fr.error);
        fr.readAsDataURL(blob);
      });
      return { ok: true, data: { dataUrl, size: blob.size } };
    } catch (e) {
      return { ok: false, error: "kept as a web link (" + (e.message || e) + ")" };
    }
  }

  // Download images and files one at a time (one big message breaks Chrome's size limit).
  const assetFailures = [];
  async function loadAssets() {
    const assets = CX_RENDER.collectAssets(data);
    if (!assets.length) return;
    const queue = assets.slice();
    let done = 0;
    async function worker() {
      while (queue.length) {
        const a = queue.shift();
        const res = a.kind === "remote" ? await fetchRemote(a.url) : await send({ type: "cx-asset", asset: a }).catch((e) => ({ ok: false, error: e.message }));
        if (a.kind === "remote") {
          if (res && res.ok && res.data) data.images[a.key] = res.data.dataUrl;
          else assetFailures.push({ ...a, error: res && res.error });
        } else if (a.kind === "image") {
          if (res && res.ok && res.data) data.images[a.key] = res.data.dataUrl;
          else assetFailures.push({ ...a, error: res && res.error });
        } else {
          data.files[a.key] =
            res && res.ok && res.data
              ? { name: a.name, dataUrl: res.data.dataUrl, size: res.data.size }
              : { name: a.name, error: (res && res.error) || "unknown error" };
          if (!(res && res.ok)) assetFailures.push({ ...a, error: res && res.error });
        }
        done++;
        status(`Downloading images and files… ${done}/${assets.length}`);
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()]);
  }

  for (const id of ["optImages", "optFiles", "optWidgets", "optTimestamps", "optReasoning", "optTools"]) $(id).addEventListener("change", render);
  $("btnHtml").addEventListener("click", wrap(exportHtml));
  $("btnPdf").addEventListener("click", wrap(exportPdf));
  $("btnMd").addEventListener("click", wrap(exportMarkdown));
  $("btnRaw").addEventListener("click", wrap(exportRaw));

  // Exposed for testing.
  window.__cxSetData = (d) => {
    data = { images: {}, files: {}, ...d };
    render();
    for (const id of ["btnHtml", "btnPdf", "btnMd", "btnRaw"]) $(id).disabled = false;
  };

  load();
})();
