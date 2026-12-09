// Turns ChatGPT's raw messages into a clean document (HTML or Markdown).
// Uses marked (Markdown) and KaTeX (formulas), both bundled in /vendor.

(function (root) {
  "use strict";

  // ---------- small helpers ----------
  const esc = (s) =>
    String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  // ChatGPT hides citation markers and UI tokens in private-use characters; drop them.
  function cleanText(s) {
    return String(s || "")
      .replace(/[ \t]*\uE200[^\uE201]*\uE201/g, "")
      .replace(/[\uE000-\uF8FF]/g, "");
  }

  function fmtTime(sec) {
    if (!sec) return "";
    try {
      return new Date(sec * 1000).toLocaleString(undefined, {
        year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
      });
    } catch {
      return "";
    }
  }

  function safeUrl(u) {
    const s = String(u || "").trim();
    return /^(https?:|mailto:|#)/i.test(s) ? s : "";
  }

  function fmtSize(n) {
    if (!n) return "";
    if (n < 1024) return n + " B";
    if (n < 1048576) return Math.round(n / 1024) + " KB";
    return (n / 1048576).toFixed(1) + " MB";
  }

  // ---------- files GPT made in its code sandbox ----------
  // sandbox:/mnt/data/report.xlsx  ->  "/mnt/data/report.xlsx"
  function sandboxPath(href) {
    const m = /^sandbox:(.+)$/i.exec(String(href || "").trim());
    if (!m) return null;
    let p = m[1].trim();
    try {
      p = decodeURI(p);
    } catch {}
    return p;
  }
  const baseName = (p) => String(p || "").split("/").filter(Boolean).pop() || "file";
  const sandboxKey = (msgId, path) => `sandbox:${msgId}:${path}`;
  const SANDBOX_LINK_RE = /\]\(\s*<?(sandbox:[^)>]+?)>?\s*\)/gi;

  // Set while rendering one message, so links know which message (and which files) they belong to.
  let ctx = { msgId: null, files: {}, showFiles: false, images: {} };
  // A web image we saved into the export (offline copy), else the web address.
  const offline = (url) => (url && ctx.images && ctx.images[url]) || url;

  function fileLink(key, inner, fallbackName) {
    const f = ctx.showFiles ? ctx.files[key] : null;
    if (f && f.dataUrl) {
      return `<a class="dl" href="${f.dataUrl}" download="${esc(f.name || fallbackName)}">${inner} <span class="muted">⬇ ${esc(fmtSize(f.size))}</span></a>`;
    }
    const why = ctx.showFiles && f && f.error ? ` <span class="img-missing">(file not included: ${esc(f.error)})</span>` : "";
    return `<span class="dl-missing">${inner}</span>${why}`;
  }

  // ---------- Markdown + math ----------
  let md = null;
  function tex(src, display) {
    try {
      return root.katex.renderToString(src, {
        displayMode: display,
        throwOnError: false,
        strict: "ignore",
        output: "htmlAndMathml",
        trust: false,
      });
    } catch {
      return `<code>${esc(src)}</code>`;
    }
  }

  function getMarked() {
    if (md) return md;
    const { Marked } = root.marked;
    md = new Marked({ gfm: true, breaks: false });
    md.use({
      extensions: [
        {
          name: "mathBlock",
          level: "block",
          start(src) {
            const m = src.match(/(^|\n)[ \t]*(\$\$|\\\[)/);
            return m ? m.index + (m[1] ? 1 : 0) : undefined;
          },
          tokenizer(src) {
            const m = /^[ \t]*(?:\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\])[ \t]*(?:\n+|$)/.exec(src);
            if (m) return { type: "mathBlock", raw: m[0], text: (m[1] != null ? m[1] : m[2]).trim() };
          },
          renderer(t) {
            return `<div class="math-block">${tex(t.text, true)}</div>\n`;
          },
        },
        {
          name: "mathInline",
          level: "inline",
          start(src) {
            const i = src.search(/\\\(|\\\[|\$/);
            return i < 0 ? undefined : i;
          },
          tokenizer(src) {
            let m = /^\\\(([\s\S]+?)\\\)/.exec(src);
            if (m) return { type: "mathInline", raw: m[0], text: m[1].trim(), display: false };
            m = /^(?:\\\[([\s\S]+?)\\\]|\$\$([\s\S]+?)\$\$)/.exec(src);
            if (m) return { type: "mathInline", raw: m[0], text: (m[1] != null ? m[1] : m[2]).trim(), display: true };
            m = /^\$(?![\s$])([^\n$]+?)(?<!\s)\$(?!\d)/.exec(src);
            if (m) return { type: "mathInline", raw: m[0], text: m[1], display: false };
          },
          renderer(t) {
            return t.display ? `<span class="math-display">${tex(t.text, true)}</span>` : tex(t.text, false);
          },
        },
      ],
      renderer: {
        // Never let raw HTML from a chat run as code in the exported file.
        html(t) {
          return esc(t.text);
        },
        link(t) {
          const inner = this.parser.parseInline(t.tokens);
          const sp = sandboxPath(t.href);
          if (sp) return fileLink(sandboxKey(ctx.msgId, sp), inner, baseName(sp));
          const href = safeUrl(t.href);
          return href ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${inner}</a>` : inner;
        },
        image(t) {
          const sp = sandboxPath(t.href);
          if (sp) {
            const f = ctx.files[sandboxKey(ctx.msgId, sp)];
            if (f && f.dataUrl && /^data:image\//.test(f.dataUrl)) return `<img class="gen" src="${f.dataUrl}" alt="${esc(t.text)}">`;
            return `<span class="img-missing">[image ${esc(baseName(sp))} not included${f && f.error ? ": " + esc(f.error) : ""}]</span>`;
          }
          const href = safeUrl(t.href);
          return href ? `<img class="web" src="${esc(offline(href))}" alt="${esc(t.text)}" loading="lazy" referrerpolicy="no-referrer">` : esc(t.text);
        },
        code(t) {
          const lang = (t.lang || "").split(/\s+/)[0];
          if (lang === "cx-chart") {
            const spec = parseJSON(t.text);
            const svg = spec && root.CX_CHART ? root.CX_CHART.svg(spec) : "";
            if (svg) return `<div class="cx-chart-wrap">${svg}</div>\n`;
          }
          if (lang === "cx-images") {
            const list = parseJSON(t.text) || [];
            const figs = list
              .map((im) => {
                const src = safeUrl(im && im.src);
                if (!src) return "";
                const img = `<img src="${esc(offline(src))}" alt="${esc(im.title || "")}" loading="lazy" referrerpolicy="no-referrer">`;
                const page = safeUrl(im.page);
                return `<figure>${page ? `<a href="${esc(page)}" target="_blank" rel="noopener noreferrer">${img}</a>` : img}</figure>`;
              })
              .join("");
            return figs ? `<div class="img-group">${figs}</div>\n` : "";
          }
          if (lang.toLowerCase() === "svg" && /^\s*<svg[\s>]/i.test(t.text)) {
            let svg = t.text.trim();
            if (!/xmlns=/.test(svg)) svg = svg.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
            return `<div class="svg-fig"><img alt="diagram" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}"></div>\n`;
          }
          return `<div class="code"><div class="code-head">${esc(lang || "code")}</div><pre><code>${esc(t.text)}</code></pre></div>\n`;
        },
      },
    });
    return md;
  }

  function mdToHtml(text, msgId) {
    ctx.msgId = msgId || null;
    // file names with spaces aren't valid Markdown links unless wrapped in <...>
    const fixed = cleanText(text).replace(SANDBOX_LINK_RE, (_, href) => `](<${href}>)`);
    return getMarked().parse(fixed);
  }

  // ---------- reading messages ----------
  const role = (m) => m && m.author && m.author.role;
  const hidden = (m) => !!(m && m.metadata && m.metadata.is_visually_hidden_from_conversation);
  const ctype = (m) => m && m.content && m.content.content_type;

  function partsText(m) {
    const c = m.content || {};
    let out = [];
    for (const p of c.parts || []) {
      if (typeof p === "string") out.push(p);
      else if (p && typeof p.text === "string") out.push(p.text);
    }
    if (typeof c.text === "string") out.push(c.text);
    return out.join("\n");
  }
  function imagePointers(m, filter) {
    const out = [];
    for (const p of (m.content && m.content.parts) || []) {
      if (p && p.content_type === "image_asset_pointer" && p.asset_pointer && (!filter || filter(p))) out.push(p.asset_pointer);
    }
    return out;
  }
  const isGenerated = (p) => !!(p.metadata && (p.metadata.dalle || p.metadata.generation));

  // Newer answers contain interactive widgets written in OpenAI's widget language ("DIL").
  // ChatGPT stores a ready-made Markdown version of those answers; use it instead of the raw widget code.
  function answerText(m) {
    const dil = m.metadata && m.metadata.model_dil_v2;
    if (dil && typeof dil.fallbackMarkdown === "string" && dil.fallbackMarkdown.trim()) return withMarkers(withRefImages(dil.fallbackMarkdown, m), m);
    return withMarkers(withRefImages(partsText(m), m), m);
  }

  // Images ChatGPT picked by searching ("AsyncImage" / image groups), by resolution id and by query.
  // groups: every picture of each search (id -> list; [] when ChatGPT itself found none).
  // idByQuery: which search a query belongs to, read from the widget code.
  function searchedImages(m) {
    const byId = {};
    const byQuery = {};
    const groups = {};
    const idByQuery = {};
    const dil = m.metadata && m.metadata.model_dil_v2;
    const results = (dil && dil.appData && dil.appData.opGenui && dil.appData.opGenui.componentResults) || {};
    for (const [id, r] of Object.entries(results)) {
      const st = r && r.state;
      if (!st || !Array.isArray(st.images)) continue;
      const list = st.images
        .map((i) => ({ src: safeUrl(i && (i.thumbnail_url || i.content_url || i.url)), title: (i && i.title) || "", page: safeUrl(i && i.url), query: (i && i.image_search_query) || "" }))
        .filter((i) => i.src);
      if (r.status === "resolved" || list.length) groups[id] = list;
      if (!list.length) continue;
      byId[id] = list[0];
      for (const i of list) if (i.query && !byQuery[i.query]) byQuery[i.query] = i;
    }
    if (dil && typeof dil.code === "string") {
      const C = dil.constants || {};
      const val = (lit, ci) => (ci != null ? C[ci] : parseJSON(lit));
      const re = /\{"query":(?:("(?:[^"\\]|\\.)*")|__dilConstants\["(\d+)"\])[^{}]*?"__resolutionId":(?:("(?:[^"\\]|\\.)*")|__dilConstants\["(\d+)"\])/g;
      for (const mm of dil.code.matchAll(re)) {
        const q = val(mm[1], mm[2]);
        const id = val(mm[3], mm[4]);
        if (typeof id !== "string") continue;
        for (const one of Array.isArray(q) ? q : [q]) if (typeof one === "string" && !idByQuery[one]) idByQuery[one] = id;
      }
    }
    return { byId, byQuery, groups, idByQuery };
  }

  // Sources a message cites, by reference id ("turn0search3" -> { url, label }).
  function citedSources(m) {
    const md = m.metadata || {};
    const out = {};
    const put = (ref, url, label) => {
      const u = safeUrl(url);
      if (ref && u && !out[ref]) out[ref] = { url: u, label: String(label || hostOf(u)) };
    };
    const refStr = (r) => (typeof r === "string" ? r : r && r.turn_index != null ? `turn${r.turn_index}${r.ref_type}${r.ref_index}` : "");
    const results = (md.model_dil_v2 && md.model_dil_v2.appData && md.model_dil_v2.appData.opGenui && md.model_dil_v2.appData.opGenui.componentResults) || {};
    for (const r of Object.values(results)) for (const it of (r && r.state && Array.isArray(r.state.items) && r.state.items) || []) put(it.ref_id, it.url, it.source_label || it.title);
    for (const g of md.search_result_groups || []) for (const e of (g && g.entries) || []) put(refStr(e.ref_id), e.url, e.attribution || (g && g.domain));
    for (const r of md.content_references || []) for (const it of (r && Array.isArray(r.items) && r.items) || []) for (const ref of it.refs || []) put(refStr(ref), it.url, it.attribution || it.title);
    return out;
  }
  function hostOf(u) {
    try {
      return new URL(u).hostname.replace(/^www\./, "");
    } catch {
      return "source";
    }
  }

  // ChatGPT's text version marks rich parts with hidden markers: image groups and charts.
  // Swap them for blocks we can draw (```cx-images / ```cx-chart).
  function withMarkers(text, m) {
    if (!/\uE200/.test(text)) return text;
    const refs = (m.metadata && m.metadata.content_references) || [];
    const found = searchedImages(m);
    let sources = null;
    return text.replace(/\uE200([a-z_]+)\uE202([\s\S]*?)\uE201/g, (all, kind, body, at) => {
      if (kind === "image_group") {
        const j = parseJSON(body) || {};
        const qs = Array.isArray(j.query) ? j.query : j.query ? [j.query] : [];
        const ids = [...new Set(qs.map((q) => found.idByQuery[q]).filter(Boolean))];
        let list = [];
        for (const id of ids) list.push(...(found.groups[id] || []));
        if (!list.length) list = qs.map((q) => found.byQuery[q]).filter(Boolean);
        const seen = new Set();
        list = list.filter((i) => !seen.has(i.src) && seen.add(i.src));
        if (list.length) return "\n\n```cx-images\n" + JSON.stringify(list) + "\n```\n\n";
        // ChatGPT searched but found no picture either: nothing to show, nothing lost.
        if (ids.length && ids.every((id) => Array.isArray(found.groups[id]) && !found.groups[id].length)) return "";
        return all;
      }
      if (kind === "entity") {
        // ["video_game", "Tiny Ride", "Miniature RC car racing game"] -> Tiny Ride
        const j = parseJSON(body);
        const v = Array.isArray(j) ? j[1] : j && (j.name || j.value || j.query);
        return typeof v === "string" ? v : all;
      }
      if (kind === "url") {
        // Label \uE202 https://...  -> a link
        const [label, href] = body.split("\uE202");
        const u = safeUrl(href);
        return u ? `[${String(label || hostOf(u)).replace(/[\[\]]/g, "")}](<${u}>)` : label || all;
      }
      if (kind === "cite") {
        // turn0search1 \uE202 turn0search4 ...  -> (Source A, Source B) as links
        if (!sources) sources = citedSources(m);
        const seen = new Set();
        const links = body
          .split("\uE202")
          .map((r) => sources[r.trim()])
          .filter((s) => s && !seen.has(s.label) && seen.add(s.label))
          .map((s) => `[${s.label.replace(/[\[\]]/g, "")}](<${s.url}>)`);
        return links.length ? `${/\s$/.test(text.slice(0, at)) ? "" : " "}(${links.join(", ")})` : "";
      }
      if (kind === "genui") {
        const ref = refs.find((r) => r && r.matched_text === all && r.data && r.data.content);
        let content = ref && ref.data.content;
        if (!content) {
          const j = parseJSON(body) || {};
          const w = j.charts_widget_v2 || Object.values(j).find((v) => v && v.content && v.content.chartType);
          content = w && w.content;
        }
        return content && content.chartType ? "\n\n```cx-chart\n" + JSON.stringify(content) + "\n```\n\n" : all;
      }
      return all;
    });
  }

  // Web-search answers show image strips. ChatGPT stores them as hidden markers plus a list of
  // "content references"; swap each marker for the pictures (linked to their source pages).
  function withRefImages(text, m) {
    const refs = (m.metadata && m.metadata.content_references) || [];
    for (const r of refs) {
      if (!r || typeof r.matched_text !== "string" || !r.matched_text || !Array.isArray(r.images) || !r.images.length) continue;
      const pics = r.images
        .map((i) => {
          const src = safeUrl(i && (i.thumbnail_url || i.content_url || i.image_url || i.url));
          if (!src) return "";
          const alt = String((i && i.title) || "image").replace(/[\[\]\n]/g, " ");
          const img = `![${alt}](<${src}>)`;
          const page = safeUrl(i && i.url);
          return page && page !== src ? `[${img}](<${page}>)` : img;
        })
        .filter(Boolean)
        .join(" ");
      if (pics && text.includes(r.matched_text)) text = text.split(r.matched_text).join(`\n\n${pics}\n\n`);
    }
    return text;
  }
  const hasWidgets = (m) => !!(m.metadata && m.metadata.model_dil_v2 && /<\/?(card|box|row|grid|slider|button|radio)/.test(partsText(m)));

  // The compiled widget code ChatGPT stores for interactive answers, plus what it needs to run offline.
  function dilOf(m) {
    const d = m.metadata && m.metadata.model_dil_v2;
    if (!d || typeof d.code !== "string" || !d.code.trim()) return null;
    const refs = (m.metadata && m.metadata.content_references) || [];
    const cdwRefs = refs.filter((r) => r && r.type === "client_defined_widget");
    const widgets = {};
    for (const [inv, info] of Object.entries(d.clientDefinedWidgets || {})) {
      const i = info && info.refIndex;
      let r = refs[i];
      if (!r || r.type !== "client_defined_widget") r = cdwRefs[i];
      if (r && r.data) widgets[inv] = { ...r.data, category: r.category };
    }
    const found = searchedImages(m);
    return {
      code: d.code,
      asyncImages: found.byId,
      asyncByQuery: found.byQuery,
      asyncGroups: found.groups,
      constants: d.constants || {},
      appData: d.appData || {},
      components: Array.isArray(d.requiredComponents) ? d.requiredComponents : [],
      widgets,
    };
  }
  // sandbox:/mnt/data/... paths mentioned anywhere in an interactive answer
  function dilSandboxPaths(m) {
    const d = m.metadata && m.metadata.model_dil_v2;
    if (!d) return [];
    let s = "";
    try {
      s = JSON.stringify([d.code, d.constants, d.appData]);
    } catch {}
    const out = new Set();
    for (const mm of s.matchAll(/sandbox:(\/[^"\\\s)<>]+)/g)) out.add(mm[1]);
    return [...out];
  }
  // What an interactive answer needs at export time: offline copies of its web pictures and the
  // files its links point to (ctx is set to the answer's message while it's rendered).
  function withOfflineImages(dil, images, msgId) {
    const swap = (map) => {
      const out = {};
      for (const [k, v] of Object.entries(map || {})) out[k] = { ...v, src: (images && images[v.src]) || v.src };
      return out;
    };
    const files = {};
    for (const p of dilSandboxPaths({ metadata: { model_dil_v2: dil } })) {
      const f = ctx.showFiles ? ctx.files[sandboxKey(msgId, p)] : null;
      files["sandbox:" + p] =
        f && f.dataUrl ? { href: f.dataUrl, name: f.name || baseName(p), size: fmtSize(f.size) } : { error: ctx.showFiles && f && f.error ? f.error : "" };
    }
    const groups = {};
    for (const [k, list] of Object.entries(dil.asyncGroups || {})) groups[k] = list.map((v) => ({ ...v, src: (images && images[v.src]) || v.src }));
    return { ...dil, asyncImages: swap(dil.asyncImages), asyncByQuery: swap(dil.asyncByQuery), asyncGroups: groups, files };
  }
  // Safe to put inside <script type="application/json">.
  const jsonForScript = (x) => JSON.stringify(x).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

  function parseJSON(s) {
    try {
      return JSON.parse(s);
    } catch {
      return null;
    }
  }

  // Tools whose pictures are internal (pages of an uploaded PDF, browsing screenshots, ...).
  const INTERNAL_TOOL = /^(myfiles_browser|file_search|browser|web|computer|bio|research|api_tool)/i;

  function attachmentsOf(m) {
    return ((m.metadata && m.metadata.attachments) || [])
      .filter((a) => a && a.name && !/^image\//.test(a.mime_type || ""))
      .map((a) => ({ id: a.id || null, name: a.name, size: a.size || 0, key: a.id ? `file:${a.id}` : null }));
  }

  // Build a list of turns: { user: {...} | null, blocks: [...] }, plus every image/file worth downloading.
  function build(data, opts) {
    const turns = [];
    const assets = [];
    const seenAsset = new Set();
    const addAsset = (a) => {
      if (!a.key || seenAsset.has(a.key)) return;
      seenAsset.add(a.key);
      assets.push(a);
    };
    const addImages = (ptrs) => ptrs.forEach((p) => addAsset({ key: p, kind: "image", pointer: p }));
    // Web images ChatGPT shows from its own image server: save a copy so the export works offline.
    const addRemote = (url) => /^https:\/\/images\.openai\.com\//.test(url || "") && addAsset({ key: url, kind: "remote", url });
    const addFiles = (files) => files.forEach((f) => f.id && addAsset({ key: f.key, kind: "file", fileId: f.id, name: f.name }));
    const shownToolImg = new Set();
    let turn = null;
    const canvases = []; // track canvases so edits can be applied
    let currentCanvas = null;

    const push = (b) => {
      if (!turn) {
        turn = { user: null, blocks: [] };
        turns.push(turn);
      }
      turn.blocks.push(b);
    };

    for (const m of data.messages || []) {
      const r = role(m);
      const t = ctype(m);
      const recip = m.recipient || "all";

      if (r === "system" || hidden(m)) continue;

      if (r === "user") {
        const files = attachmentsOf(m);
        const images = imagePointers(m);
        addImages(images);
        addFiles(files);
        turn = {
          user: { text: cleanText(partsText(m)), images, files, time: m.create_time },
          blocks: [],
        };
        turns.push(turn);
        continue;
      }

      if (r === "assistant") {
        if (t === "thoughts") {
          if (opts.reasoning) {
            const items = (m.content.thoughts || []).map((th) => ({ summary: th.summary || "", content: th.content || "" }));
            if (items.length) push({ kind: "reasoning", items });
          }
          continue;
        }
        if (t === "reasoning_recap") continue;

        if (/canmore\.create_textdoc/.test(recip)) {
          const j = parseJSON(partsText(m)) || {};
          currentCanvas = { kind: "canvas", name: j.name || "Canvas", type: j.type || "document", content: j.content || "", edits: 0 };
          canvases.push(currentCanvas);
          push(currentCanvas);
          continue;
        }
        if (/canmore\.update_textdoc/.test(recip)) {
          const j = parseJSON(partsText(m));
          if (currentCanvas && j && Array.isArray(j.updates)) {
            for (const u of j.updates) {
              try {
                const re = new RegExp(u.pattern, (u.multiple ? "g" : "") + "s");
                const rep = String(u.replacement == null ? "" : u.replacement);
                currentCanvas.content = currentCanvas.content.replace(re, () => rep);
              } catch {}
            }
            currentCanvas.edits++;
          }
          continue;
        }
        if (recip !== "all") {
          // a tool call (code run, search, ...)
          if (opts.tools && /^(python|container\.exec)/.test(recip)) {
            let code = partsText(m);
            const j = parseJSON(code);
            if (j && Array.isArray(j.cmd)) code = j.cmd.join(" ");
            push({ kind: "toolcode", lang: recip.startsWith("python") ? "python" : "shell", code });
          }
          continue;
        }
        if (t === "text" || t === "multimodal_text") {
          const text = answerText(m);
          const imgs = imagePointers(m);
          addImages(imgs);
          // links to files GPT made with code: [Download](sandbox:/mnt/data/x.xlsx)
          for (const lm of text.matchAll(SANDBOX_LINK_RE)) {
            const p = sandboxPath(lm[1]);
            if (p) addAsset({ key: sandboxKey(m.id, p), kind: "sandbox", messageId: m.id, path: p, name: baseName(p) });
          }
          // ...and the same kind of link inside an interactive answer (e.g. its Link component)
          for (const p of dilSandboxPaths(m)) addAsset({ key: sandboxKey(m.id, p), kind: "sandbox", messageId: m.id, path: p, name: baseName(p) });
          const files = attachmentsOf(m);
          addFiles(files);
          for (const list of Object.values(searchedImages(m).groups)) for (const im of list) addRemote(im.src);
          for (const u of text.matchAll(/https:\/\/images\.openai\.com\/[^)\s>"]+/g)) addRemote(u[0]);
          if (text.trim() || imgs.length) push({ kind: "answer", text, images: imgs, time: m.create_time, widgets: hasWidgets(m), dil: dilOf(m), msgId: m.id });
          if (files.length) push({ kind: "files", files });
        }
        continue;
      }

      if (r === "tool") {
        // Generated pictures and charts from code runs; skip internal ones (e.g. PDF pages GPT read).
        const toolName = (m.author && m.author.name) || "";
        const internal = INTERNAL_TOOL.test(toolName);
        let pics = imagePointers(m, (p) => isGenerated(p) || !internal);
        const agg = m.metadata && m.metadata.aggregate_result;
        if (agg && Array.isArray(agg.messages)) {
          for (const x of agg.messages) if (x && x.message_type === "image" && x.image_url) pics.push(x.image_url);
        }
        pics = pics.filter((p) => !shownToolImg.has(p) && shownToolImg.add(p));
        addImages(pics);
        if (pics.length) push({ kind: "images", images: pics });
        // canvas ids, so we can swap in ChatGPT's final saved version
        const cv = m.metadata && m.metadata.canvas;
        if (cv && cv.textdoc_id && /canmore\.create_textdoc/.test(toolName) && currentCanvas && !currentCanvas.id) currentCanvas.id = cv.textdoc_id;
        const files = attachmentsOf(m);
        addFiles(files);
        if (files.length) push({ kind: "files", files });
        if (opts.tools) {
          if (t === "execution_output") {
            const out = partsText(m);
            if (out.trim()) push({ kind: "tooloutput", text: out });
          }
        }
      }
    }

    // Use ChatGPT's saved final version of each canvas when we have it.
    const docs = Array.isArray(data.textdocs) ? data.textdocs : [];
    for (const c of canvases) {
      const d = c.id && docs.find((x) => x && (x.id || x.textdoc_id) === c.id);
      if (d && typeof d.content === "string") {
        c.content = d.content;
        if (d.title) c.name = d.title;
      }
    }

    // Drop empty turns
    return { turns: turns.filter((tn) => tn.user || tn.blocks.length), assets };
  }
  const buildModel = (data, opts) => build(data, opts).turns;
  // Everything the export page should download: [{key, kind: "image"|"file"|"sandbox", ...}]
  const collectAssets = (data) => build(data, { reasoning: false, tools: false }).assets;

  // ---------- HTML ----------
  function imgTag(ptr, images, cls) {
    const src = images && images[ptr];
    if (!src) return `<div class="img-missing">[image not included]</div>`;
    return `<img class="${cls || ""}" src="${src}" alt="">`;
  }

  function fileChips(files, opts) {
    return files
      .map((f) => {
        const got = opts.files && f.key && ctx.files[f.key];
        if (got && got.dataUrl) {
          return `<a class="file" href="${got.dataUrl}" download="${esc(f.name)}">📎 ${esc(f.name)} <span class="muted">⬇ ${esc(fmtSize(got.size || f.size))}</span></a>`;
        }
        const why = opts.files && got && got.error ? ` title="not included: ${esc(got.error)}"` : "";
        return `<span class="file"${why}>📎 ${esc(f.name)}</span>`;
      })
      .join("");
  }

  function canvasHTML(b) {
    const isDoc = !b.type || b.type === "document";
    const lang = isDoc ? "" : b.type.replace(/^code\//, "");
    const body = isDoc
      ? `<div class="md">${mdToHtml(b.content)}</div>`
      : `<div class="code"><div class="code-head">${esc(lang)}</div><pre><code>${esc(b.content)}</code></pre></div>`;
    const note = b.edits ? ` <span class="muted">· final version after ${b.edits} edit${b.edits > 1 ? "s" : ""}</span>` : "";
    return `<section class="canvas"><div class="canvas-head">Canvas: ${esc(b.name)}${note}</div>${body}</section>`;
  }

  function toHTML(data, opts) {
    const model = buildModel(data, opts);
    const images = opts.images ? data.images || {} : {};
    ctx = { msgId: null, files: data.files || {}, showFiles: !!opts.files, images };
    const parts = [];
    let dilCount = 0;
    let userCount = 0;

    for (const tn of model) {
      parts.push(`<div class="turn">`);
      if (tn.user) {
        userCount++;
        const u = tn.user;
        const imgs = opts.images && u.images.length ? `<div class="user-imgs">${u.images.map((p) => imgTag(p, images, "thumb")).join("")}</div>` : "";
        const files = u.files.length ? `<div class="files">${fileChips(u.files, opts)}</div>` : "";
        const time = opts.timestamps && u.time ? `<div class="time">${esc(fmtTime(u.time))}</div>` : "";
        parts.push(
          `<div class="user">${imgs}${files}${u.text.trim() ? `<div class="bubble">${esc(u.text)}</div>` : ""}${time}</div>`
        );
      }
      if (tn.blocks.length) {
        parts.push(`<div class="assistant"><div class="who">ChatGPT</div>`);
        for (const b of tn.blocks) {
          if (b.kind === "answer") {
            const live = opts.widgets && b.dil;
            if (live) {
              const id = dilCount++;
              parts.push(`<div class="md dil-host" data-dil="${id}">${mdToHtml(b.text, b.msgId)}</div>`);
              parts.push(`<script type="application/json" class="dil-data" data-dil="${id}">${jsonForScript(withOfflineImages(b.dil, images, b.msgId))}</script>`);
            } else if (b.text.trim()) parts.push(`<div class="md">${mdToHtml(b.text, b.msgId)}</div>`);
            if (b.widgets && !live) parts.push(`<div class="note">This answer had interactive widgets (sliders, buttons, quizzes). They are shown here as text and pictures; open the original chat to use them.</div>`);
            if (opts.images && b.images.length) parts.push(`<div class="gen-imgs">${b.images.map((p) => imgTag(p, images, "gen")).join("")}</div>`);
          } else if (b.kind === "images") {
            if (opts.images) parts.push(`<div class="gen-imgs">${b.images.map((p) => imgTag(p, images, "gen")).join("")}</div>`);
          } else if (b.kind === "files") {
            parts.push(`<div class="files left">${fileChips(b.files, opts)}</div>`);
          } else if (b.kind === "canvas") {
            parts.push(canvasHTML(b));
          } else if (b.kind === "reasoning") {
            parts.push(
              `<div class="reasoning"><div class="label">Reasoning</div>${b.items
                .map((it) => `${it.summary ? `<div class="r-sum">${esc(cleanText(it.summary))}</div>` : ""}<div class="md">${mdToHtml(it.content)}</div>`)
                .join("")}</div>`
            );
          } else if (b.kind === "toolcode") {
            parts.push(`<div class="tool"><div class="label">Code run</div><div class="code"><div class="code-head">${esc(b.lang)}</div><pre><code>${esc(b.code)}</code></pre></div></div>`);
          } else if (b.kind === "tooloutput") {
            parts.push(`<div class="tool"><div class="label">Output</div><pre class="out">${esc(b.text)}</pre></div>`);
          }
        }
        parts.push(`</div>`);
      }
      parts.push(`</div>`);
    }

    const meta = [
      `Exported from ChatGPT on ${esc(new Date().toLocaleString())}`,
      `${userCount} message${userCount === 1 ? "" : "s"} from you`,
      data.model ? `model: ${esc(data.model)}` : "",
    ].filter(Boolean);
    const notes = (opts.notes || []).filter(Boolean);
    const warn =
      (data.complete === false ? `<div class="warn">Very long chat: only the most recent part could be exported.</div>` : "") +
      (notes.length ? `<div class="warn">This export may be incomplete:<ul>${notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>` : "");
    const link = safeUrl(data.url) ? ` · <a href="${esc(data.url)}">Open original chat</a>` : "";
    return {
      title: data.title || "ChatGPT chat",
      widgets: dilCount,
      body: `<header class="doc-head"><h1>${esc(data.title || "ChatGPT chat")}</h1><div class="muted">${meta.join(" · ")}${link}</div>${warn}</header>${parts.join("\n")}`,
    };
  }

  // ---------- Markdown ----------
  function mathToDollars(s) {
    // Protect code blocks / inline code from changes.
    const keep = [];
    s = s.replace(/```[\s\S]*?```|`[^`\n]*`/g, (m) => {
      keep.push(m);
      return `\u0000${keep.length - 1}\u0000`;
    });
    s = s
      .replace(/\\\[([\s\S]+?)\\\]/g, (_, x) => `$$${x.trim()}$$`.replace(/^/, "\n").replace(/$/, "\n"))
      .replace(/\\\(([\s\S]+?)\\\)/g, (_, x) => `$${x.trim()}$`);
    return s.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[+i]);
  }

  function cxBlocksToMarkdown(text, imageRef, opts) {
    return text.replace(/```cx-(images|chart)\n([\s\S]*?)\n```/g, (all, kind, body) => {
      const j = parseJSON(body);
      if (!j) return "";
      if (kind === "images") {
        return j
          .map((im) => {
            const local = opts.images && imageRef ? imageRef(im.src) : null;
            return `![${String(im.title || "image").replace(/[\[\]]/g, "")}](<${local || im.src}>)`;
          })
          .join(" ");
      }
      const series = j.series || [];
      const rows = j.formattedData || j.data || [];
      if (!rows.length || !series.length) return "";
      const head = [j.xKey || ""].concat(series.map((s) => s.label || s.dataKey));
      const lines = ["| " + head.join(" | ") + " |", "|" + head.map(() => "---").join("|") + "|"];
      for (const r of rows) lines.push("| " + [r[j.xKey]].concat(series.map((s) => r[s.dataKey])).join(" | ") + " |");
      return `_Chart (${j.chartType || "bar"}):_\n\n` + lines.join("\n");
    });
  }

  // imageRef(ptr) -> relative path or null; fileRef(key) -> relative path or null
  function toMarkdown(data, opts, imageRef, fileRef) {
    const model = buildModel(data, opts);
    const fref = (key) => (opts.files && fileRef && key ? fileRef(key) : null);
    const mdPath = (p) => "<" + p + ">";
    const fileLine = (f) => {
      const ref = fref(f.key);
      return ref ? `📎 [${f.name}](${mdPath(ref)})` : `📎 ${f.name}`;
    };
    const out = [];
    out.push(`# ${data.title || "ChatGPT chat"}`, "");
    out.push(`> Exported from ChatGPT on ${new Date().toLocaleString()}${safeUrl(data.url) ? ` · [Original chat](${data.url})` : ""}`, "");
    if (data.complete === false) out.push("> Very long chat: only the most recent part could be exported.", "");
    const img = (ptr) => {
      const ref = opts.images && imageRef ? imageRef(ptr) : null;
      return ref ? `![image](${ref})` : null;
    };

    for (const tn of model) {
      out.push("---", "");
      if (tn.user) {
        const u = tn.user;
        out.push(`### You${opts.timestamps && u.time ? ` · ${fmtTime(u.time)}` : ""}`, "");
        for (const p of u.images) {
          const i = img(p);
          if (i) out.push(i, "");
        }
        if (u.files.length) out.push(u.files.map(fileLine).join("  \n"), "");
        if (u.text.trim()) out.push(u.text.trim(), "");
      }
      if (tn.blocks.length) {
        out.push("### ChatGPT", "");
        for (const b of tn.blocks) {
          if (b.kind === "answer") {
            if (b.text.trim()) {
              const text = b.text.replace(SANDBOX_LINK_RE, (all, href) => {
                const p = sandboxPath(href);
                const ref = p && fref(sandboxKey(b.msgId, p));
                return ref ? `](${mdPath(ref)})` : "](#file-not-included)";
              });
              out.push(cxBlocksToMarkdown(mathToDollars(cleanText(text)), imageRef, opts).trim(), "");
            }
            if (b.widgets) out.push("_(This answer had interactive widgets. Open the original chat to use them.)_", "");
            for (const p of b.images) {
              const i = img(p);
              if (i) out.push(i, "");
            }
          } else if (b.kind === "images") {
            for (const p of b.images) {
              const i = img(p);
              if (i) out.push(i, "");
            }
          } else if (b.kind === "files") {
            out.push(b.files.map(fileLine).join("  \n"), "");
          } else if (b.kind === "canvas") {
            out.push(`#### Canvas: ${b.name}${b.edits ? ` (final version after ${b.edits} edit${b.edits > 1 ? "s" : ""})` : ""}`, "");
            if (!b.type || b.type === "document") out.push(mathToDollars(cleanText(b.content)).trim(), "");
            else out.push("```" + b.type.replace(/^code\//, ""), b.content, "```", "");
          } else if (b.kind === "reasoning") {
            out.push("> **Reasoning**");
            for (const it of b.items) {
              const text = `${it.summary ? `**${cleanText(it.summary)}** ` : ""}${cleanText(it.content)}`.trim();
              out.push(...text.split("\n").map((l) => "> " + l));
            }
            out.push("");
          } else if (b.kind === "toolcode") {
            out.push(`_Code run:_`, "", "```" + b.lang, b.code, "```", "");
          } else if (b.kind === "tooloutput") {
            out.push(`_Output:_`, "", "```", b.text, "```", "");
          }
        }
      }
    }
    return out.join("\n");
  }

  // ---------- health check ----------
  // Looks for things in the chat this version doesn't understand, so the user can be warned that
  // the export may be incomplete (usually because ChatGPT changed something).
  // Returns [{ level: "error" | "warn" | "info", update: bool, text }]
  function diagnose(data) {
    const out = [];
    const add = (level, update, text) => out.push({ level, update, text });
    const msgs = Array.isArray(data && data.messages) ? data.messages : [];
    if (!msgs.length) {
      add("error", true, "ChatGPT sent no messages for this chat.");
      return out;
    }
    let turns = [];
    try {
      turns = buildModel(data, { reasoning: false, tools: false });
    } catch (e) {
      add("error", true, "The chat couldn't be processed (" + (e.message || e) + ").");
      return out;
    }
    if (!turns.length) add("error", true, "None of the messages could be read.");

    const count = {};
    const bump = (k, v) => ((count[k] = count[k] || {}), (count[k][v] = (count[k][v] || 0) + 1));
    const OK_TYPES = new Set(["text", "multimodal_text", "thoughts", "reasoning_recap", "code"]);
    const OK_PARTS = new Set(["image_asset_pointer", "audio_transcription", "audio_asset_pointer", "real_time_user_audio_video_asset_pointer", "video_container_asset_pointer"]);
    const player = root.CXDIL && root.CXDIL.supported;
    const knownEl = player ? new Set(player.elements) : null;
    const knownIcon = player ? new Set(player.icons) : null;
    const knownComp = player ? new Set(player.components) : null;

    for (const m of msgs) {
      const r = role(m);
      if (!r || r === "system" || hidden(m)) continue;
      const shown = r === "user" || (r === "assistant" && (m.recipient || "all") === "all");
      if (!shown) continue;
      const t = ctype(m);
      if (t && !OK_TYPES.has(t)) bump("types", t);
      for (const p of (m.content && m.content.parts) || []) {
        if (p && typeof p === "object" && typeof p.text !== "string" && !OK_PARTS.has(p.content_type)) bump("parts", p.content_type || "unknown");
      }
      if (r !== "assistant" || (t !== "text" && t !== "multimodal_text")) continue;
      let text = "";
      try {
        text = answerText(m);
      } catch {}
      for (const mm of text.matchAll(/\uE200(image_group|genui)\uE202/g)) bump("markers", mm[1] === "genui" ? "chart or widget" : "image group");
      const dil = m.metadata && m.metadata.model_dil_v2;
      if (dil && !dil.code) bump("dilNoCode", "x");
      if (dil && dil.code && player) {
        for (const mm of dil.code.matchAll(/__dil\.jsx\("([^"]+)"/g)) if (!knownEl.has(mm[1])) bump("elements", mm[1]);
        for (const mm of dil.code.matchAll(/__dil\.jsx\("icon",\{[^}]*?"name":"([^"]+)"/g)) {
          const n = mm[1];
          if (!knownIcon.has(n) && !knownIcon.has(n.replace(/-(filled|fill|solid)$/, ""))) bump("icons", n);
        }
        for (const c of dil.requiredComponents || []) if (!knownComp.has(c)) bump("components", c);
        const refs = (m.metadata && m.metadata.content_references) || [];
        for (const rf of refs) {
          if (!rf || rf.type !== "client_defined_widget") continue;
          const wt = (rf.data && rf.data.widget_type) || rf.category;
          if (!/code_block|chart/.test(wt || "") && rf.category !== "visualization") bump("widgets", wt || "unknown");
        }
      }
    }
    const list = (o) => Object.entries(o).map(([k, n]) => (n > 1 ? `${k} ×${n}` : k)).join(", ");
    if (count.types) add("warn", true, `Some messages are of a kind this version doesn't know and were skipped: ${list(count.types)}.`);
    if (count.parts) add("warn", true, `Some message parts of an unknown kind were skipped: ${list(count.parts)}.`);
    if (count.markers) add("warn", true, `Some pictures or charts couldn't be filled in (${list(count.markers)}).`);
    if (count.components) add("warn", true, `Interactive answers use components this version doesn't know: ${list(count.components)}. They are shown in a simpler form (text or link) or left out.`);
    if (count.elements) add("warn", true, `Interactive answers use building blocks this version doesn't know: ${list(count.elements)}. They are shown in a simpler form.`);
    if (count.widgets) add("warn", true, `Some embedded widgets aren't supported: ${list(count.widgets)}. Their raw content is shown instead.`);
    if (count.icons) add("info", true, `A few icons aren't available and are left out: ${list(count.icons)}.`);
    if (count.dilNoCode) add("info", false, `${count.dilNoCode.x} interactive answer(s) had no widget code saved, so ChatGPT's text version is used for them.`);
    if (data.complete === false) add("warn", false, "This chat is very long: only the most recent part could be exported.");
    return out;
  }

  root.CX_RENDER = { toHTML, toMarkdown, buildModel, collectAssets, cleanText, mdToHtml, diagnose };
})(typeof window !== "undefined" ? window : globalThis);
