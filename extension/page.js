// Runs inside the ChatGPT page (MAIN world).
// When asked, it reads the open chat through ChatGPT's own API using your existing sign-in,
// downloads its images and files one at a time, and hands them to content.js. Nothing goes anywhere else.

(() => {
  if (window.__cxPage) return;
  window.__cxPage = true;

  const MAX_PAGES = 300; // 300 x 10 turns
  const ID_RE = /\/c\/([0-9a-f-]{36})/i;
  const Q = "num_turns=10&include_has_versions=true";
  const MAX_FILE_BYTES = 40 * 1024 * 1024; // Chrome can't pass much more than this between tabs

  let token = null;
  let tokenAt = 0;
  async function getToken() {
    if (token && Date.now() - tokenAt < 10 * 60000) return token;
    const j = await fetch("/api/auth/session", { credentials: "include" }).then((r) => r.json());
    token = j && j.accessToken;
    tokenAt = Date.now();
    return token;
  }
  async function authHeaders() {
    const t = await getToken();
    return t ? { Authorization: "Bearer " + t } : {};
  }
  async function api(path) {
    const r = await fetch(path, { credentials: "include", headers: await authHeaders() });
    if (r.status === 401) token = null;
    if (!r.ok) {
      let detail = "";
      try {
        const j = await r.json();
        detail = j && (typeof j.detail === "string" ? j.detail : j.detail && j.detail.message);
      } catch {}
      throw new Error(`ChatGPT returned HTTP ${r.status}${detail ? ": " + detail : ""}`);
    }
    return r.json();
  }

  function send(reqId, type, payload) {
    window.postMessage({ source: "cx-page", reqId, type, ...payload }, location.origin);
  }

  function blobToDataURL(blob) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = () => reject(fr.error);
      fr.readAsDataURL(blob);
    });
  }

  function chatId() {
    const m = location.pathname.match(ID_RE);
    if (!m) throw new Error("Open a chat first.");
    return m[1];
  }

  // Fetch a signed download link. ChatGPT's own links need the sign-in token;
  // links to its file storage are on another site and must be fetched WITHOUT cookies,
  // otherwise the browser blocks them (this was why images went missing).
  async function fetchDownloadUrl(url) {
    const abs = new URL(url, location.origin);
    const same = abs.origin === location.origin;
    const r = await fetch(abs.href, same ? { credentials: "include", headers: await authHeaders() } : { credentials: "omit", mode: "cors" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const blob = await r.blob();
    if (blob.size > MAX_FILE_BYTES) throw new Error(`too big to embed (${Math.round(blob.size / 1048576)} MB)`);
    return blob;
  }

  // Try each way ChatGPT has of handing out a file until one works.
  async function downloadFileId(fileId, convId) {
    const id = encodeURIComponent(fileId);
    const c = encodeURIComponent(convId);
    const candidates = [
      `/backend-api/files/download/${id}?conversation_id=${c}&inline=false`, // newer "sediment://" files need the chat id
      `/backend-api/files/download/${id}?download_intent=false&inline=true`,
      `/backend-api/files/${id}/download`,
    ];
    let lastErr = null;
    for (const path of candidates) {
      try {
        const info = await api(path);
        if (!info || !info.download_url) throw new Error((info && (info.error_message || info.status)) || "no download link");
        return await fetchDownloadUrl(info.download_url);
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error("download failed");
  }

  // Files GPT wrote in its code sandbox (links like sandbox:/mnt/data/report.xlsx).
  // These only exist while the sandbox is alive (roughly an hour after GPT made them).
  async function downloadSandbox(convId, messageId, path) {
    const q = `message_id=${encodeURIComponent(messageId)}&sandbox_path=${encodeURIComponent(path)}`;
    const expired = "expired - ChatGPT deletes files from code runs after a while";
    let info;
    try {
      info = await api(`/backend-api/conversation/${convId}/interpreter/download?${q}`);
    } catch (e) {
      console.warn("ChatGPT Exporter:", path, e.message);
      throw new Error(expired);
    }
    if (!info || !info.download_url) throw new Error(expired);
    return fetchDownloadUrl(info.download_url);
  }

  async function getAsset(asset) {
    const convId = chatId();
    let blob;
    if (asset.kind === "image") {
      const ptr = String(asset.pointer);
      blob = await downloadFileId(ptr.split("://").pop(), convId);
    } else if (asset.kind === "file") {
      blob = await downloadFileId(asset.fileId, convId);
    } else if (asset.kind === "sandbox") {
      blob = await downloadSandbox(convId, asset.messageId, asset.path);
    } else {
      throw new Error("unknown asset");
    }
    return { dataUrl: await blobToDataURL(blob), size: blob.size, mime: blob.type };
  }

  // Older format: a tree of messages; follow the branch that is currently shown.
  async function fromMapping(id, conv) {
    const out = [];
    let node = conv.current_node && conv.mapping[conv.current_node];
    const seen = new Set();
    while (node && !seen.has(node.id)) {
      seen.add(node.id);
      if (node.message) out.push(node.message);
      node = node.parent ? conv.mapping[node.parent] : null;
    }
    if (!out.length) for (const n of Object.values(conv.mapping)) if (n && n.message) out.push(n.message);
    out.sort((a, b) => (a.create_time || 0) - (b.create_time || 0));
    let textdocs = [];
    try {
      const td = await api(`/backend-api/conversation/${id}/textdocs`);
      textdocs = Array.isArray(td) ? td : (td && (td.textdocs || td.items)) || [];
    } catch {}
    return {
      id, url: location.href, title: conv.title || "ChatGPT chat", create_time: conv.create_time, update_time: conv.update_time,
      model: conv.default_model_slug || null, complete: true, via: "older-route", messages: out, textdocs, images: {}, files: {},
    };
  }

  async function exportChat(reqId) {
    const id = chatId();

    send(reqId, "progress", { text: "Reading the chat…" });
    let first = null;
    let firstErr = null;
    try {
      first = await api(`/backend-api/conversations/${id}?${Q}`);
      if (!first || !Array.isArray(first.messages)) throw new Error("ChatGPT's reply had an unexpected format (no message list)");
    } catch (e) {
      firstErr = e;
    }
    if (firstErr) {
      // Fall back to ChatGPT's older way of loading a whole chat at once.
      send(reqId, "progress", { text: "Trying another way to read the chat…" });
      let conv = null;
      try {
        conv = await api(`/backend-api/conversation/${id}`);
      } catch {}
      if (conv && conv.mapping && typeof conv.mapping === "object") return fromMapping(id, conv);
      throw new Error(firstErr.message);
    }
    const messages = [...(first.messages || [])];
    let page = first.page_info;
    let pages = 1;
    while (page && page.has_previous_page && page.start_cursor && pages < MAX_PAGES) {
      send(reqId, "progress", { text: `Reading older messages… (${messages.length} so far)` });
      const older = await api(`/backend-api/conversations/${id}/messages?before=${encodeURIComponent(page.start_cursor)}&${Q}`);
      messages.push(...(older.messages || []));
      page = older.page_info;
      pages++;
    }

    // De-duplicate and sort oldest -> newest.
    const byId = new Map();
    for (const msg of messages) if (msg && msg.id) byId.set(msg.id, msg);
    const sorted = [...byId.values()].sort((a, b) => (a.create_time || 0) - (b.create_time || 0));

    // Final versions of canvases, if ChatGPT offers them (best effort).
    let textdocs = [];
    try {
      const td = await api(`/backend-api/conversation/${id}/textdocs`);
      textdocs = Array.isArray(td) ? td : (td && (td.textdocs || td.items)) || [];
    } catch {}

    return {
      id,
      url: location.href,
      title: first.title || "ChatGPT chat",
      create_time: first.create_time,
      update_time: first.update_time,
      model: first.default_model_slug || null,
      complete: !(page && page.has_previous_page),
      messages: sorted,
      textdocs,
      images: {},
      files: {},
    };
  }

  window.addEventListener("message", async (e) => {
    if (e.source !== window || !e.data || e.data.source !== "cx-ui") return;
    const { reqId, type } = e.data;
    try {
      if (type === "export") send(reqId, "result", { data: await exportChat(reqId) });
      else if (type === "asset") send(reqId, "result", { data: await getAsset(e.data.asset) });
    } catch (err) {
      send(reqId, "error", { error: String((err && err.message) || err) });
    }
  });
})();
