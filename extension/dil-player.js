// Offline player for ChatGPT's interactive answers (sliders, step-through diagrams, quizzes, ...).
// ChatGPT stores those answers as compiled code ("model_dil_v2.code") that builds the answer out of
// building blocks (box, row, card, slider, button, math, svg, ...). This file provides those building
// blocks as plain HTML/SVG so the answer works in an exported file without ChatGPT.
// If anything goes wrong, the text version that is already on the page stays.

(function () {
  "use strict";
  if (window.CXDIL) return;

  const SVG_NS = "http://www.w3.org/2000/svg";
  const Fragment = function DILFragment() {};

  // ---------- helpers ----------
  const isObj = (v) => v && typeof v === "object";
  const KEEP_CAMEL = new Set([
    "viewBox", "preserveAspectRatio", "gradientUnits", "gradientTransform", "patternUnits", "patternContentUnits",
    "patternTransform", "markerWidth", "markerHeight", "markerUnits", "refX", "refY", "textLength", "lengthAdjust",
    "stdDeviation", "pathLength", "clipPathUnits", "spreadMethod", "startOffset", "maskUnits", "maskContentUnits",
    "filterUnits", "primitiveUnits", "baseFrequency", "numOctaves", "tableValues", "keyPoints", "keySplines",
    "keyTimes", "calcMode", "attributeName", "repeatCount", "fx", "fy",
  ]);
  const kebab = (k) => k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
  const SPACE = (v) => (typeof v === "number" || /^\d+(\.\d+)?$/.test(String(v)) ? Number(v) * 4 + "px" : String(v));
  const LEN = (v) => (typeof v === "number" ? v + "px" : String(v));
  const RADIUS = { none: "0", xs: "2px", sm: "4px", md: "8px", lg: "12px", xl: "16px", "2xl": "20px", full: "9999px" };
  const BG = {
    surface: "#ffffff", "surface-primary": "#ffffff", "surface-secondary": "#f7f7f8", "surface-tertiary": "#ececf1",
    primary: "#111827", secondary: "#f3f4f6", success: "#dcfce7", danger: "#fee2e2", error: "#fee2e2", warning: "#fef3c7", info: "#dbeafe",
  };
  const FG = {
    default: "", primary: "", secondary: "#6b7280", tertiary: "#9ca3af", muted: "#6b7280", success: "#16a34a",
    danger: "#dc2626", error: "#dc2626", warning: "#d97706", info: "#2563eb", accent: "#10a37f", inverse: "#ffffff",
  };
  function colorOf(v, table) {
    if (v == null || v === false) return "";
    const s = String(v).trim();
    if (/^(#|rgb|hsl|var\(|currentColor$)/i.test(s)) return s;
    if (s in table) return table[s];
    for (const k of ["success", "danger", "error", "warning", "info", "secondary", "tertiary"]) if (s.includes(k)) return table[k] || "";
    if (/^[a-z]+$/i.test(s) && window.CSS && CSS.supports("color", s)) return s;
    return "";
  }
  const ALIGN = { start: "flex-start", end: "flex-end", center: "center", stretch: "stretch", baseline: "baseline" };
  const JUSTIFY = { start: "flex-start", end: "flex-end", center: "center", between: "space-between", around: "space-around", evenly: "space-evenly" };
  const TEXT_SIZE = { xs: "12px", sm: "13.5px", md: "15.5px", lg: "17px", xl: "20px", "2xl": "24px" };
  const WEIGHT = { light: 300, normal: 400, regular: 400, medium: 500, semibold: 600, bold: 700 };
  const TITLE = { "3xl": ["h1", "30px"], "2xl": ["h1", "26px"], xl: ["h2", "22px"], lg: ["h3", "19px"], md: ["h4", "17px"], sm: ["h5", "15.5px"], xs: ["h6", "14px"] };
  function safeUrl(u) {
    const s = String(u || "").trim();
    return /^(https?:|mailto:|#)/i.test(s) ? s : "";
  }
  function safeImg(u) {
    const s = String(u || "").trim();
    return /^(https?:|data:image\/)/i.test(s) ? s : "";
  }

  // Lucide-style icons (24x24, stroked)
  const ICONS = {
    "chevron-left": ["m15 18-6-6 6-6"], "chevron-right": ["m9 18 6-6-6-6"], "chevron-up": ["m18 15-6-6-6 6"], "chevron-down": ["m6 9 6 6 6-6"],
    "arrow-right": ["M5 12h14", "m12 5 7 7-7 7"], "arrow-left": ["m12 19-7-7 7-7", "M19 12H5"], "arrow-up": ["m5 12 7-7 7 7", "M12 19V5"], "arrow-down": ["M12 5v14", "m19 12-7 7-7-7"],
    "rotate-ccw": ["M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8", "M3 3v5h5"], "rotate-cw": ["M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8", "M21 3v5h-5"],
    "refresh-cw": ["M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8", "M21 3v5h-5", "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16", "M8 16H3v5"],
    check: ["M20 6 9 17l-5-5"], x: ["M18 6 6 18", "m6 6 12 12"], plus: ["M5 12h14", "M12 5v14"], minus: ["M5 12h14"],
    play: ["M6 3l14 9-14 9z"], pause: ["M7 4h3v16H7z", "M14 4h3v16h-3z"], "skip-forward": ["M5 4l10 8-10 8z", "M19 5v14"], "skip-back": ["M19 20 9 12l10-8z", "M5 19V5"],
    info: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M12 16v-4", "M12 8h.01"], "circle-check": ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "m9 12 2 2 4-4"],
    "circle-x": ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "m15 9-6 6", "m9 9 6 6"], lightbulb: ["M9 18h6", "M10 22h4", "M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"],
    sparkles: ["M12 3l1.9 5.8L20 10l-6.1 1.2L12 17l-1.9-5.8L4 10l6.1-1.2z"], star: ["M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"],
    "external-link": ["M15 3h6v6", "M10 14 21 3", "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"], shuffle: ["M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22", "m18 2 4 4-4 4", "M2 6h1.9c1.5 0 2.9.9 3.6 2.2", "M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8", "m18 14 4 4-4 4"],
    "alert-triangle": ["m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3", "M12 9v4", "M12 17h.01"],
    "help-circle": ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3", "M12 17h.01"],
    eye: ["M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"], target: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12z", "M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"],
    "book-open": ["M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z", "M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"], zap: ["M13 2 3 14h9l-1 8 10-12h-9l1-8z"],
    flag: ["M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z", "M4 22v-7"], lock: ["M5 11h14v11H5z", "M7 11V7a5 5 0 0 1 10 0v4"],
  };
  ICONS["check-circle"] = ICONS["circle-check"];
  ICONS["x-circle"] = ICONS["circle-x"];
  ICONS["check-circle-2"] = ICONS["circle-check"];
  ICONS["alert-circle"] = ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M12 8v4", "M12 16h.01"];
  ICONS["circle-alert"] = ICONS["alert-circle"];
  ICONS["triangle-alert"] = ICONS["alert-triangle"];
  ICONS["circle-help"] = ICONS["help-circle"];
  ICONS["lightbulb-on"] = ICONS.lightbulb;

  // ---------- problems worth telling the user about ----------
  // Collected while drawing; the export page shows them as warnings.
  const issues = new Map();
  let issueTimer = null;
  function report(kind, detail) {
    const key = kind + "|" + (detail || "");
    const it = issues.get(key) || { kind, detail: String(detail || "").slice(0, 160), count: 0 };
    it.count++;
    issues.set(key, it);
    clearTimeout(issueTimer);
    issueTimer = setTimeout(sendIssues, 50);
  }
  function sendIssues() {
    try {
      if (window.parent && window.parent !== window) window.parent.postMessage({ type: "cx-dil-issues", issues: [...issues.values()] }, "*");
    } catch {}
  }
  function fallbackNote(hostEl) {
    if (hostEl.querySelector(":scope > .dil-fallback-note")) return;
    const n = document.createElement("div");
    n.className = "dil-fallback-note";
    n.textContent = "The interactive version of this answer couldn't be shown, so ChatGPT's text version is shown instead. Open the original chat to use it.";
    hostEl.insertBefore(n, hostEl.firstChild);
  }

  // Building blocks this player knows (the export page uses this list to warn about new ones).
  const SUPPORTED = [
    "text", "bold", "strong", "italic", "em", "strike", "strikethrough", "s", "underline", "code", "link", "a", "caption", "label", "title",
    "box", "stack", "column", "col", "row", "card", "grid", "grid-item", "spacer", "divider", "icon", "badge", "tag", "chip", "pill",
    "button", "slider", "range", "input", "textarea", "text-field", "checkbox", "switch", "toggle", "select", "dropdown",
    "segmented-control", "tabs", "radio-group", "radio", "list", "list-item", "table", "table-row", "table-cell", "math", "image", "img",
    "progress", "pressable", "clickable", "blockquote", "quote", "__chatgptClientDefinedWidget", "__async-image", "__async-image-group", "__link", "__cite", "__entity", "__component",
    // SVG
    "svg", "g", "rect", "circle", "ellipse", "line", "polyline", "polygon", "path", "text", "tspan", "defs", "linearGradient",
    "radialGradient", "stop", "marker", "pattern", "clipPath", "mask", "use", "title", "desc", "filter", "feGaussianBlur",
    "feOffset", "feBlend", "feDropShadow", "feFlood", "feComposite", "feMerge", "feMergeNode", "symbol", "animate", "animateTransform",
  ];
  // ChatGPT's own components a widget can use. null = draws nothing (e.g. memory citations).
  const KNOWN_COMPONENTS = { AsyncImage: "__async-image", Image: "image", AsyncImageGroup: "__async-image-group", Link: "__link", Cite: "__cite", Entity: "__entity", MemoryCite: null };

  // Icons: the full Lucide set (icons.js; only the ones a chat uses are put into the file),
  // then the few hand-drawn ones above as a fallback.
  function iconShapes(name) {
    const lib = window.CX_ICONS || {};
    const alias = window.CX_ICON_ALIASES || {};
    const s = lib[name] || lib[alias[name]];
    if (s) return s.split("|");
    return ICONS[name] || null;
  }

  // ---------- KaTeX ----------
  const texCache = new Map();
  function texHTML(src, display) {
    const key = (display ? "D" : "I") + src;
    let out = texCache.get(key);
    if (out == null) {
      try {
        out = window.katex.renderToString(String(src), { displayMode: !!display, throwOnError: false, strict: "ignore", output: "htmlAndMathml", trust: false });
      } catch {
        out = "<code>" + String(src).replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</code>";
      }
      texCache.set(key, out);
    }
    return out;
  }

  // ---------- host nodes ----------
  // { t: tag, ns: svg?, a: attributes, p: DOM properties, on: events, k: children, tex, key }  or  { text }
  function H(t, a, k, extra) {
    return Object.assign({ t, ns: false, a: a || {}, p: null, on: null, k: k || [] }, extra);
  }
  function styleStr(o) {
    let s = "";
    for (const k in o) if (o[k] !== "" && o[k] != null) s += kebab(k) + ":" + o[k] + ";";
    return s;
  }
  function call(fn, ...args) {
    if (typeof fn !== "function") return;
    try {
      fn(...args);
    } catch (e) {
      console.warn("Widget action failed:", e);
      report("action-failed", e && e.message);
    }
  }

  // ---------- one interactive answer ----------
  function Instance(hostEl, data) {
    this.el = hostEl;
    this.data = data;
    this.state = new Map();
    this.memo = new Map();
    this.effects = [];
    this.cursor = 0;
    this.root = null;
    this.queued = false;
    this.radioSeq = 0;
  }

  Instance.prototype.hookKey = function (opts, kind) {
    return opts && isObj(opts) && opts.key != null ? kind + ":k:" + opts.key : kind + ":i:" + this.cursor++;
  };

  Instance.prototype.api = function () {
    const inst = this;
    const depsChanged = (a, b) => !a || !b || a.length !== b.length || a.some((x, i) => !Object.is(x, b[i]));
    const dil = {
      render(node) {
        inst.root = node;
      },
      useState(init, opts) {
        const key = inst.hookKey(opts, "s");
        if (!inst.state.has(key)) inst.state.set(key, typeof init === "function" ? init() : init);
        const set = (v) => {
          const old = inst.state.get(key);
          const nv = typeof v === "function" ? v(old) : v;
          if (!Object.is(old, nv)) {
            inst.state.set(key, nv);
            inst.schedule();
          }
        };
        return [inst.state.get(key), set];
      },
      useReducer(reducer, init, initFn) {
        const [s, set] = dil.useState(() => (initFn ? initFn(init) : init));
        return [s, (action) => set((old) => reducer(old, action))];
      },
      useRef(init) {
        const key = inst.hookKey(null, "r");
        if (!inst.memo.has(key)) inst.memo.set(key, { current: init });
        return inst.memo.get(key);
      },
      useMemo(fn, deps) {
        const key = inst.hookKey(null, "m");
        const old = inst.memo.get(key);
        if (old && !depsChanged(old.deps, deps)) return old.value;
        const value = fn();
        inst.memo.set(key, { value, deps });
        return value;
      },
      useCallback(fn, deps) {
        return dil.useMemo(() => fn, deps);
      },
      useEffect(fn, deps) {
        const key = inst.hookKey(null, "e");
        const old = inst.memo.get(key);
        if (old && deps && !depsChanged(old.deps, deps)) return;
        inst.memo.set(key, { deps });
        inst.effects.push(() => {
          if (old && typeof old.cleanup === "function") call(old.cleanup);
          try {
            const c = fn();
            inst.memo.get(key).cleanup = c;
          } catch (e) {
            console.warn(e);
          }
        });
      },
      useConstants() {
        return inst.data.constants || {};
      },
      useAppData(sel) {
        const app = inst.data.appData || {};
        try {
          return typeof sel === "function" ? sel(app) : app;
        } catch {
          return undefined;
        }
      },
    };
    dil.useLayoutEffect = dil.useEffect;
    // Anything else the code asks DIL for: a harmless stand-in.
    return new Proxy(dil, {
      get(t, k) {
        if (k in t) return t[k];
        if (typeof k === "string") report("unknown-api", "DIL." + k);
        return () => undefined;
      },
    });
  };

  Instance.prototype.schedule = function () {
    if (this.queued) return;
    this.queued = true;
    Promise.resolve().then(() => {
      this.queued = false;
      this.render();
    });
  };

  Instance.prototype.render = function () {
    this.cursor = 0;
    this.radioSeq = 0;
    this.effects = [];
    let host;
    try {
      host = this.expand(this.root, { svg: false, inText: false, radio: null });
    } catch (e) {
      console.warn("Interactive answer could not be drawn; showing the text version.", e);
      report(this.live ? "update-failed" : "draw-failed", e && e.message);
      if (!this.live) fallbackNote(this.el);
      return false;
    }
    if (!this.live) {
      this.el.textContent = "";
      this.el.classList.add("dil-live");
      this.live = true;
    }
    patchChildren(this.el, host);
    const fx = this.effects;
    this.effects = [];
    fx.forEach((f) => f());
    return true;
  };

  // Turn the answer's element tree into host nodes.
  Instance.prototype.expand = function (node, ctx) {
    const out = [];
    const walk = (n, c) => {
      if (n == null || n === false || n === true) return;
      if (Array.isArray(n)) return n.forEach((x) => walk(x, c));
      if (typeof n === "string" || typeof n === "number" || typeof n === "bigint") {
        out.push({ text: String(n) });
        return;
      }
      if (!isObj(n) || !("type" in n)) return;
      const { type, props } = n;
      const kids = props.children;
      if (type === Fragment) return walk(kids, c);
      if (typeof type === "function") {
        let r = null;
        try {
          r = type(Object.assign({}, props));
        } catch (e) {
          console.warn("Widget part failed:", e);
          report("part-failed", e && e.message);
        }
        return walk(r, c);
      }
      const h = this.element(String(type), props, kids, c);
      if (Array.isArray(h)) out.push(...h);
      else if (h) out.push(h);
    };
    walk(node, ctx);
    return out;
  };

  Instance.prototype.kids = function (children, ctx) {
    return this.expand(children, ctx);
  };

  Instance.prototype.element = function (type, P, children, ctx) {
    const inst = this;
    const kids = (c2) => inst.kids(children, Object.assign({}, ctx, c2 || {}));

    // ----- SVG -----
    if (type === "svg" || ctx.svg) {
      const a = {};
      for (const k in P) {
        if (k === "children" || k === "key" || P[k] == null || P[k] === false || typeof P[k] === "function") continue;
        if (k === "className") a.class = P[k];
        else if (k === "style" && isObj(P[k])) a.style = styleStr(P[k]);
        else if (k === "href" || k === "xlinkHref") {
          const u = String(P[k]);
          if (u.startsWith("#") || safeImg(u)) a.href = u;
        } else a[KEEP_CAMEL.has(k) ? k : kebab(k)] = P[k] === true ? "" : P[k];
      }
      if (type === "svg") {
        if (!a.xmlns) a.xmlns = SVG_NS;
        a.class = ((a.class || "") + " dil-svg").trim();
        if (a.width == null && a.height == null) a.width = "100%";
      }
      if (/^(script|foreignObject|iframe|a)$/i.test(type)) return null;
      return H(type, a, kids({ svg: true }), { ns: true });
    }

    const st = {};
    const cls = [];
    const common = () => {
      if (P.width != null) st.width = LEN(P.width);
      if (P.height != null) st.height = LEN(P.height);
      if (P.minWidth != null) st.minWidth = LEN(P.minWidth);
      if (P.maxWidth != null) st.maxWidth = LEN(P.maxWidth);
      if (P.minHeight != null) st.minHeight = LEN(P.minHeight);
      if (P.maxHeight != null) st.maxHeight = LEN(P.maxHeight);
      if (P.size != null && /box|circle|square/.test(type)) st.width = st.height = LEN(P.size);
      if (P.padding != null) st.padding = SPACE(P.padding);
      if (P.paddingX != null) st.paddingLeft = st.paddingRight = SPACE(P.paddingX);
      if (P.paddingY != null) st.paddingTop = st.paddingBottom = SPACE(P.paddingY);
      if (P.margin != null) st.margin = SPACE(P.margin);
      if (P.radius != null) st.borderRadius = RADIUS[P.radius] || LEN(P.radius);
      if (P.background != null) st.background = colorOf(P.background, BG);
      if (P.border) {
        const b = P.border;
        const bw = isObj(b) && b.size != null ? LEN(b.size) : "1px";
        const bc = isObj(b) ? colorOf(b.color, FG) : b === true ? "" : colorOf(b, FG);
        st.border = bw + " " + (isObj(b) && b.style ? b.style : "solid") + " " + (bc || "var(--line, #e5e7eb)");
      }
      if (P.aspectRatio != null) {
        const m = /^\s*([\d.]+)\s*[:/]\s*([\d.]+)\s*$/.exec(String(P.aspectRatio));
        st.aspectRatio = m ? m[1] + " / " + m[2] : String(P.aspectRatio);
      }
      if (P.opacity != null) st.opacity = P.opacity;
      if (P.flex != null) st.flex = typeof P.flex === "number" ? P.flex + " 1 0%" : String(P.flex);
      if (P.overflow != null) st.overflow = P.overflow;
      if (P.textAlign != null) st.textAlign = P.textAlign;
      if (P.color != null && !/button|badge/.test(type)) st.color = colorOf(P.color, FG);
      if (P.tabularNums) st.fontVariantNumeric = "tabular-nums";
      if (P.weight != null) st.fontWeight = WEIGHT[P.weight] || P.weight;
    };
    const flex = (dir, defaults) => {
      cls.push("dil-flex");
      st.display = "flex";
      st.flexDirection = (P.direction || dir) === "row" ? "row" : "column";
      if (st.flexDirection === "column") cls.push("dil-col");
      const gap = P.gap != null ? P.gap : defaults.gap;
      if (gap != null) st.gap = SPACE(gap);
      const align = P.align || defaults.align;
      if (align) st.alignItems = ALIGN[align] || align;
      if (P.justify) st.justifyContent = JUSTIFY[P.justify] || P.justify;
      if (P.wrap) st.flexWrap = P.wrap === true || P.wrap === "wrap" ? "wrap" : P.wrap;
    };
    const finish = (tag, kidsArr, extra) => {
      const a = Object.assign({}, (extra && extra.a) || {});
      if (cls.length) a.class = cls.join(" ");
      const s = styleStr(st);
      if (s) a.style = s;
      return H(tag, a, kidsArr, extra && extra.rest);
    };

    switch (type) {
      case "text": {
        common();
        cls.push("dil-text");
        if (P.size) st.fontSize = TEXT_SIZE[P.size] || LEN(P.size);
        if (P.italic) st.fontStyle = "italic";
        return finish(ctx.inText ? "span" : "p", kids({ inText: true }));
      }
      case "bold":
      case "strong":
        return H("strong", {}, kids({ inText: true }));
      case "italic":
      case "em":
        return H("em", {}, kids({ inText: true }));
      case "strike":
      case "strikethrough":
      case "s":
        return H("s", {}, kids({ inText: true }));
      case "underline":
        return H("u", {}, kids({ inText: true }));
      case "code": {
        if (P.block || P.language) {
          return H("div", { class: "code" }, [H("div", { class: "code-head" }, [{ text: P.language || "code" }]), H("pre", {}, [H("code", {}, kids({ inText: true }))])]);
        }
        return H("code", {}, kids({ inText: true }));
      }
      case "link":
      case "a": {
        const href = safeUrl(P.href || P.url);
        return href ? H("a", { href, target: "_blank", rel: "noopener noreferrer" }, kids({ inText: true })) : H("span", {}, kids({ inText: true }));
      }
      case "caption": {
        common();
        cls.push("dil-caption");
        return finish(ctx.inText ? "span" : "div", kids({ inText: true }));
      }
      case "label": {
        common();
        cls.push("dil-label");
        return finish(ctx.inText ? "span" : "div", kids({ inText: true }));
      }
      case "title": {
        common();
        const [tag, size] = TITLE[P.size] || TITLE.md;
        cls.push("dil-title");
        st.fontSize = size;
        return finish(ctx.inText ? "span" : tag, kids({ inText: true }));
      }
      case "box":
      case "stack":
      case "column":
      case "col":
        common();
        cls.push("dil-box");
        flex("col", {});
        return finish("div", kids({ inText: false }));
      case "row":
        common();
        cls.push("dil-row");
        flex("row", { gap: 2, align: "center" });
        return finish("div", kids({ inText: false }));
      case "pressable":
      case "clickable": {
        common();
        cls.push("dil-box", "dil-pressable");
        flex("col", {});
        const node = finish("div", kids({ inText: false }), { a: { role: "button", tabindex: "0" } });
        const fire = () => call(P.onClick || P.onPress);
        node.on = { click: fire, keydown: (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), fire()) };
        return node;
      }
      case "blockquote":
      case "quote":
        return H("blockquote", { class: "dil-quote" }, kids({ inText: false }));
      case "__link": {
        // ChatGPT's Link component: a web link, or a file GPT made ("sandbox:/mnt/data/x.py").
        const res = ((((inst.data.appData || {}).opGenui || {}).componentResults || {})[P.__resolutionId] || {}).state || {};
        const url = String(P.url || P.href || res.url || "");
        const label = P.children != null ? kids({ inText: true }) : [{ text: String(P.title || res.title || P.label || url.split("/").pop() || "link") }];
        if (/^sandbox:/i.test(url)) {
          const f = (inst.data.files || {})[url];
          if (f && f.href) return H("a", { class: "dl dil-link", href: f.href, download: f.name || "file" }, label.concat(f.size ? [H("span", { class: "muted" }, [{ text: " ⬇ " + f.size }])] : []));
          return H("span", { class: "dl-missing dil-link" }, label.concat(f && f.error ? [H("span", { class: "img-missing" }, [{ text: " (file not included: " + f.error + ")" }])] : []));
        }
        const href = safeUrl(url);
        return href ? H("a", { class: "dil-link", href, target: "_blank", rel: "noopener noreferrer" }, label) : H("span", {}, label);
      }
      case "__cite": {
        // ChatGPT's source pill after a sentence ("PyTorch main documentation +1"), linking to the source.
        const res = ((((inst.data.appData || {}).opGenui || {}).componentResults || {})[P.__resolutionId] || {}).state || {};
        const items = (Array.isArray(res.items) ? res.items : []).filter((it) => it && safeUrl(it.url));
        if (!items.length) return null;
        const first = items[0];
        const label = String(first.source_label || first.title || new URL(first.url).hostname.replace(/^www\./, ""));
        const tip = items.map((it) => (it.title || it.url) + (it.source_label ? " — " + it.source_label : "")).join("\n");
        return H("a", { class: "dil-cite", href: safeUrl(first.url), target: "_blank", rel: "noopener noreferrer", title: tip }, [{ text: label }].concat(items.length > 1 ? [H("span", { class: "dil-cite-more" }, [{ text: "+" + (items.length - 1) }])] : []));
      }
      case "__entity": {
        // A highlighted term (e.g. "MNIST"); in ChatGPT clicking it opens a details panel, here it shows a tooltip.
        const res = ((((inst.data.appData || {}).opGenui || {}).componentResults || {})[P.__resolutionId] || {}).state || {};
        const pl = res.action_payload || {};
        const value = String(P.value != null ? P.value : res.value != null ? res.value : pl.query || "");
        const tip = P.disambig || (pl.extraParams && pl.extraParams.disambiguation) || "";
        if (!value) return P.children != null ? H("span", {}, kids({ inText: true })) : null;
        return H("span", { class: "dil-entity", title: tip }, [{ text: value }]);
      }
      case "__component": {
        // A ChatGPT component this version doesn't know: show what it contains, so nothing is lost.
        const res = ((((inst.data.appData || {}).opGenui || {}).componentResults || {})[P.__resolutionId] || {}).state || {};
        if (P.children != null) return H(ctx.inText ? "span" : "div", {}, kids({ inText: ctx.inText }));
        const url = safeUrl(P.url || P.href || res.url || "");
        const label = P.title || P.label || P.text || res.title || res.label || res.text || "";
        if (url) return H("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, [{ text: String(label || url) }]);
        return label ? H("span", {}, [{ text: String(label) }]) : null;
      }
      case "__async-image": {
        const imgs = inst.data.asyncImages || {};
        const hit = imgs[P.__resolutionId] || (inst.data.asyncByQuery || {})[P.query] || null;
        common();
        cls.push("dil-aimg");
        if (!st.aspectRatio) st.aspectRatio = "4 / 3";
        if (P.radius == null) st.borderRadius = "16px";
        const src = hit && safeImg(hit.src);
        const searched = (inst.data.asyncGroups || {})[P.__resolutionId];
        if (!src && Array.isArray(searched) && !searched.length) return null; // ChatGPT found no picture either
        if (!src) {
          report("image-missing", P.query || P.__resolutionId);
          cls.push("dil-aimg-missing");
          return finish("div", [H("span", {}, [{ text: "Image: " + (P.query || "") }])]);
        }
        const img = H("img", { src, alt: (hit && hit.title) || P.query || "", loading: "lazy", referrerpolicy: "no-referrer", style: "object-fit:" + (P.fit || "cover") });
        return finish("div", [hit.page ? H("a", { href: hit.page, target: "_blank", rel: "noopener noreferrer", title: hit.title || "" }, [img]) : img]);
      }
      case "__async-image-group": {
        // A strip or "bento" collage of pictures ChatGPT found on the web.
        const list = ((inst.data.asyncGroups || {})[P.__resolutionId] || []).filter((i) => safeImg(i.src));
        if (!list.length) {
          if (!Array.isArray((inst.data.asyncGroups || {})[P.__resolutionId])) report("image-missing", Array.isArray(P.query) ? P.query.join(", ") : P.query || P.__resolutionId);
          return null;
        }
        const m = /^\s*([\d.]+)\s*[:/]\s*([\d.]+)\s*$/.exec(String(P.aspectRatio || ""));
        const ratio = m ? m[1] + " / " + m[2] : "4 / 3";
        const bento = P.layout === "bento" && list.length >= 3;
        const item = (hit, i) => {
          const img = H("img", { src: safeImg(hit.src), alt: hit.title || "", loading: "lazy", referrerpolicy: "no-referrer" });
          const style = "aspect-ratio:" + (bento && i === 0 ? "auto" : ratio) + (bento && i === 0 ? ";grid-column:span 2;grid-row:span 2" : "");
          return H("div", { class: "dil-aimg dil-gimg", style }, [hit.page ? H("a", { href: hit.page, target: "_blank", rel: "noopener noreferrer", title: hit.title || "" }, [img]) : img]);
        };
        return H("div", { class: "dil-igroup" + (bento ? " dil-igroup-bento" : list.length === 1 ? " dil-igroup-one" : "") }, list.map(item));
      }
      case "card":
        common();
        cls.push("dil-card");
        flex("col", { gap: 3 });
        return finish("div", kids({ inText: false }));
      case "grid": {
        common();
        cls.push("dil-grid");
        st.display = "grid";
        const cols = P.columns != null ? P.columns : 2;
        st.gridTemplateColumns = typeof cols === "number" || /^\d+$/.test(String(cols)) ? `repeat(${cols}, minmax(0, 1fr))` : String(cols);
        st.gap = SPACE(P.gap != null ? P.gap : 2);
        if (P.align) st.alignItems = ALIGN[P.align] || P.align;
        return finish("div", kids({ inText: false }));
      }
      case "grid-item": {
        common();
        cls.push("dil-flex");
        st.display = "flex";
        st.flexDirection = "column";
        st.gap = SPACE(P.gap != null ? P.gap : 1);
        st.minWidth = "0";
        const span = P.span || P.colSpan || P.columnSpan;
        if (span) st.gridColumn = "span " + span;
        return finish("div", kids({ inText: false }));
      }
      case "spacer":
        return H("div", { class: "dil-spacer", style: P.size != null ? `flex:0 0 ${SPACE(P.size)}` : "" });
      case "divider":
        return H("hr", { class: "dil-divider" });
      case "icon": {
        const name = String(P.name || "");
        const filled = /-(filled|fill|solid)$/.test(name);
        const paths = iconShapes(name) || (filled && iconShapes(name.replace(/-(filled|fill|solid)$/, ""))) || null;
        if (!paths) {
          report("unknown-icon", name);
          return null;
        }
        const px = typeof P.size === "number" ? P.size : { xs: 12, sm: 16, md: 18, lg: 22, xl: 26, "2xl": 32, "3xl": 40, "4xl": 48 }[P.size] || 16;
        const color = colorOf(P.color, FG);
        const isCircle = (d) => d.startsWith("M12 22a10 10") || d.startsWith("M2 12a10 10");
        const shape = (d, a) => (d[0] === "*" ? H("path", { d: d.slice(1), fill: "currentColor", stroke: "none" }, [], { ns: true }) : H("path", Object.assign({ d }, a), [], { ns: true }));
        const parts = filled && paths.some(isCircle)
          ? [H("circle", { cx: 12, cy: 12, r: 11, fill: "currentColor", stroke: "none" }, [], { ns: true })].concat(paths.filter((d) => !isCircle(d)).map((d) => shape(d, { stroke: "#fff" })))
          : paths.map((d) => shape(d, filled ? { fill: "currentColor" } : {}));
        return H(
          "svg",
          { xmlns: SVG_NS, viewBox: "0 0 24 24", width: px, height: px, fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", class: "dil-icon", style: color ? "color:" + color : "" },
          parts,
          { ns: true }
        );
      }
      case "badge":
      case "tag":
      case "chip":
      case "pill": {
        common();
        cls.push("dil-badge");
        const c = colorOf(P.color, FG);
        if (c) st.color = c;
        return finish("span", kids({ inText: true }));
      }
      case "button": {
        common();
        cls.push("dil-btn", "dil-btn-" + (P.variant || "solid"), "dil-c-" + (P.color || "primary"));
        if (P.block) cls.push("dil-block");
        const node = finish("button", kids({ inText: true }), { a: { type: "button" } });
        node.p = { disabled: !!P.disabled };
        node.on = { click: () => !P.disabled && call(P.onClick) };
        return node;
      }
      case "slider":
      case "range": {
        const node = H("input", { type: "range", class: "dil-slider", min: P.min != null ? P.min : 0, max: P.max != null ? P.max : 100, step: P.step != null ? P.step : 1 });
        node.p = { value: String(P.value != null ? P.value : P.defaultValue != null ? P.defaultValue : 0), disabled: !!P.disabled };
        node.on = { input: (e) => call(P.onChange, Number(e.target.value)) };
        return node;
      }
      case "input":
      case "textarea":
      case "text-field": {
        const multi = type === "textarea" || P.multiline;
        const kind = P.inputType || P.type || "text";
        const node = H(multi ? "textarea" : "input", Object.assign({ class: "dil-input" }, multi ? {} : { type: /^(number|text|email|search|tel|url)$/.test(kind) ? kind : "text" }, P.placeholder ? { placeholder: P.placeholder } : {}, P.min != null ? { min: P.min } : {}, P.max != null ? { max: P.max } : {}, P.step != null ? { step: P.step } : {}));
        node.p = { value: P.value == null ? "" : String(P.value), disabled: !!P.disabled };
        node.on = { input: (e) => call(P.onChange, e.target.value) };
        return node;
      }
      case "checkbox":
      case "switch":
      case "toggle": {
        const box = H("input", { type: "checkbox" });
        box.p = { checked: !!(P.checked != null ? P.checked : P.value), disabled: !!P.disabled };
        box.on = { change: (e) => call(P.onChange, e.target.checked) };
        const lbl = P.label != null ? [{ text: String(P.label) }] : kids({ inText: true });
        return H("label", { class: "dil-check" }, [box].concat(lbl));
      }
      case "select":
      case "dropdown": {
        const opts = Array.isArray(P.options) ? P.options : [];
        const node = H("select", { class: "dil-input" }, opts.map((o) => {
          const v = isObj(o) ? o.value : o;
          return H("option", { value: String(v) }, [{ text: String(isObj(o) ? (o.label != null ? o.label : o.value) : o) }]);
        }));
        node.p = { value: P.value == null ? "" : String(P.value) };
        node.on = { change: (e) => call(P.onChange, e.target.value) };
        return node;
      }
      case "segmented-control":
      case "tabs": {
        const opts = Array.isArray(P.options) ? P.options : [];
        return H("div", { class: "dil-seg", role: "radiogroup" }, opts.map((o) => {
          const v = isObj(o) ? o.value : o;
          const b = H("button", { type: "button", class: "dil-seg-btn" + (String(v) === String(P.value) ? " on" : "") }, [{ text: String(isObj(o) ? (o.label != null ? o.label : o.value) : o) }]);
          b.on = { click: () => call(P.onChange, v) };
          return b;
        }));
      }
      case "radio-group": {
        const group = { name: "dilr" + inst.uid + "_" + inst.radioSeq++, value: P.value, onChange: P.onChange };
        common();
        cls.push("dil-radios");
        flex(P.direction === "row" ? "row" : "col", { gap: 1 });
        return finish("div", kids({ radio: group, inText: false }));
      }
      case "radio": {
        const g = ctx.radio || { name: "dilr" + inst.uid + "_x", value: undefined };
        const val = P.value;
        const input = H("input", { type: "radio", name: g.name, value: String(val) });
        input.p = { checked: g.value != null && String(g.value) === String(val), disabled: !!P.disabled };
        input.on = { change: () => call(g.onChange, val) };
        return H("label", { class: "dil-check" }, [input, H("span", {}, kids({ inText: true, radio: null }))]);
      }
      case "list": {
        const ordered = P.marker === "number" || P.ordered || P.type === "number";
        return H(ordered ? "ol" : "ul", { class: "dil-list" }, kids({ inText: false }));
      }
      case "list-item":
        return H("li", {}, kids({ inText: false }));
      case "table":
        return H("div", { class: "dil-table-wrap" }, [H("table", {}, [H("tbody", {}, kids({ inText: false }))])]);
      case "table-row":
        return H("tr", {}, kids({ inText: false }));
      case "table-cell": {
        const a = {};
        if (P.align) a.style = "text-align:" + ({ end: "right", start: "left", center: "center" }[P.align] || P.align);
        if (P.colSpan) a.colspan = P.colSpan;
        return H(P.header ? "th" : "td", a, kids({ inText: false }));
      }
      case "math": {
        const src = P.value != null ? P.value : P.tex != null ? P.tex : typeof children === "string" ? children : "";
        const display = !!P.block && !ctx.inText;
        return H(display ? "div" : "span", { class: display ? "math-block" : "math-inline" }, [], { tex: { src: String(src), display: !!P.block } });
      }
      case "image":
      case "img": {
        const src = safeImg(P.src || P.url);
        if (!src) return null;
        common();
        cls.push("dil-img");
        return finish("img", [], { a: { src, alt: P.alt || "", loading: "lazy", referrerpolicy: "no-referrer" } });
      }
      case "progress": {
        const max = Number(P.max != null ? P.max : 100) || 100;
        const pct = Math.max(0, Math.min(100, (Number(P.value) / max) * 100));
        return H("div", { class: "dil-progress" }, [H("div", { style: "width:" + pct + "%" })]);
      }
      case "__chatgptClientDefinedWidget": {
        const w = (inst.data.widgets || {})[P.invocationId];
        if (!w) {
          report("widget-missing", P.invocationId);
          return null;
        }
        if (/chart/.test(w.widget_type || "") || w.category === "visualization") {
          const svg = window.CX_CHART && isObj(w.content) ? window.CX_CHART.svg(w.content) : "";
          if (svg) return H("div", { class: "cx-chart-wrap" }, [], { html: svg });
          report("unknown-chart", (w.content && w.content.chartType) || w.widget_type);
          return H("pre", { class: "out" }, [{ text: JSON.stringify(w.content, null, 1) }]);
        }
        if (w.widget_type === "code_block" || w.category === "code_block" || w.language != null) {
          return H("div", { class: "code" }, [H("div", { class: "code-head" }, [{ text: w.language || "code" }]), H("pre", {}, [H("code", {}, [{ text: String(w.content || "") }])])]);
        }
        report("unknown-widget", w.widget_type || w.category);
        return H("pre", { class: "out" }, [{ text: typeof w.content === "string" ? w.content : JSON.stringify(w.content || w.text || "", null, 1) }]);
      }
      case "script":
      case "style":
      case "iframe":
      case "object":
      case "embed":
        return null;
      default: {
        // Unknown building block: show what's inside.
        report("unknown-element", type);
        common();
        return finish(ctx.inText ? "span" : "div", kids({}));
      }
    }
  };

  // ---------- applying host nodes to the page ----------
  function create(h) {
    if (h.text != null) return document.createTextNode(h.text);
    const el = h.ns ? document.createElementNS(SVG_NS, h.t) : document.createElement(h.t);
    el.__t = h.t;
    el.__ns = !!h.ns;
    update(el, h);
    return el;
  }
  function same(dom, h) {
    if (h.text != null) return dom.nodeType === 3;
    return dom.nodeType === 1 && dom.__t === h.t && dom.__ns === !!h.ns;
  }
  function update(el, h) {
    const prev = el.__a || {};
    for (const k in prev) if (!(k in h.a)) el.removeAttribute(k);
    for (const k in h.a) {
      const v = h.a[k];
      if (prev[k] === v) continue;
      if (v == null || v === false) el.removeAttribute(k);
      else el.setAttribute(k, v === true ? "" : String(v));
    }
    el.__a = h.a;
    if (h.p) for (const k in h.p) if (el[k] !== h.p[k]) el[k] = h.p[k];
    el.__on = h.on || {};
    for (const type in el.__on) {
      el.__bound = el.__bound || {};
      if (!el.__bound[type]) {
        el.__bound[type] = true;
        el.addEventListener(type, (e) => el.__on[type] && el.__on[type](e));
      }
    }
    if (h.html != null) {
      if (el.__html !== h.html) {
        el.innerHTML = h.html;
        el.__html = h.html;
      }
      return;
    }
    if (h.tex) {
      const key = (h.tex.display ? "D" : "I") + h.tex.src;
      if (el.__tex !== key) {
        el.innerHTML = texHTML(h.tex.src, h.tex.display);
        el.__tex = key;
      }
      return;
    }
    patchChildren(el, h.k);
  }
  function patchChildren(el, kids) {
    for (let i = 0; i < kids.length; i++) {
      const k = kids[i];
      const dom = el.childNodes[i];
      if (!dom) el.appendChild(create(k));
      else if (same(dom, k)) {
        if (k.text != null) {
          if (dom.data !== k.text) dom.data = k.text;
        } else update(dom, k);
      } else el.replaceChild(create(k), dom);
    }
    while (el.childNodes.length > kids.length) el.removeChild(el.lastChild);
  }

  // ---------- starting up ----------
  let uid = 0;
  function toast(text) {
    let t = document.getElementById("dil-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "dil-toast";
      document.body.appendChild(t);
    }
    t.textContent = text;
    t.className = "show";
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => (t.className = ""), 4500);
  }

  function mount(hostEl, data) {
    const inst = new Instance(hostEl, data);
    inst.uid = uid++;
    const jsx = (type, props, ...children) => {
      const p = Object.assign({}, props || {});
      if (children.length) p.children = children.length === 1 ? children[0] : children;
      return { type, props: p };
    };
    const __dil = { jsx, jsxs: jsx, createElement: jsx, Fragment };
    const GenUI = new Proxy(
      {
        issueNewTurn(text) {
          toast("This button continues the conversation inside ChatGPT" + (text ? ": “" + String(text).slice(0, 120) + (String(text).length > 120 ? "…" : "") + "”" : "") + ". Open the original chat to use it.");
        },
      },
      { get: (t, k) => (k in t ? t[k] : () => undefined) }
    );
    const names = ["DIL", "__dil", "GenUI"];
    const values = [inst.api(), __dil, GenUI];
    for (const n of data.components || []) {
      if (/^[A-Za-z_$][\w$]*$/.test(n) && !names.includes(n)) {
        names.push(n);
        if (!(n in KNOWN_COMPONENTS)) report("unknown-component", n);
        const as = n in KNOWN_COMPONENTS ? KNOWN_COMPONENTS[n] : "__component";
        values.push(as ? (props) => jsx(as, props) : () => null);
      }
    }
    try {
      new Function(...names, data.code)(...values);
    } catch (e) {
      console.warn("Interactive answer could not start; showing the text version.", e);
      report("start-failed", e && e.message);
      fallbackNote(hostEl);
      return null;
    }
    if (!inst.root) {
      report("start-failed", "no content");
      fallbackNote(hostEl);
      return null;
    }
    inst.render();
    return inst;
  }

  function mountAll() {
    if (!window.katex) console.warn("KaTeX missing: formulas in interactive answers will show as code.");
    const blobs = document.querySelectorAll('script[type="application/json"].dil-data');
    for (const s of blobs) {
      const host = document.querySelector('.dil-host[data-dil="' + s.getAttribute("data-dil") + '"]');
      if (!host) continue;
      let data;
      try {
        data = JSON.parse(s.textContent);
      } catch {
        continue;
      }
      mount(host, data);
    }
    sendIssues();
  }

  window.CXDIL = { mount, mountAll, supported: { elements: SUPPORTED, get icons() { return Object.keys(ICONS).concat(Object.keys(window.CX_ICONS || {}), Object.keys(window.CX_ICON_ALIASES || {})); }, components: Object.keys(KNOWN_COMPONENTS) }, issues: () => [...issues.values()] };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountAll);
  else mountAll();
})();
