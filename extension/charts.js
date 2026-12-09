// Draws ChatGPT chart widgets ("charts_widget_v2", Recharts-style JSON) as a static SVG string.
// Used for the HTML/PDF export (no script needed to show it) and by the widget player.

(function (root) {
  "use strict";

  const PALETTE = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#ec4899", "#84cc16"];
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const num = (v) => (typeof v === "number" ? v : v == null || v === "" ? NaN : Number(v));

  function compact(v) {
    const a = Math.abs(v);
    const f = (x, s) => (Math.round(x * 10) / 10).toString().replace(/\.0$/, "") + s;
    if (a >= 1e12) return f(v / 1e12, "T");
    if (a >= 1e9) return f(v / 1e9, "B");
    if (a >= 1e6) return f(v / 1e6, "M");
    if (a >= 1e3) return f(v / 1e3, "K");
    return String(Math.round(v * 100) / 100);
  }
  function fmt(v, how) {
    if (!isFinite(v)) return "";
    if (how === "percent") return (Math.abs(v) <= 1 ? Math.round(v * 1000) / 10 : Math.round(v * 10) / 10) + "%";
    if (how === "currency") return "$" + compact(v);
    if (how === "compact" || Math.abs(v) >= 10000) return compact(v);
    return (Math.round(v * 100) / 100).toLocaleString("en-US");
  }
  function niceTicks(min, max, count) {
    if (!(max > min)) {
      max = min + 1;
    }
    const span = max - min;
    const step0 = span / Math.max(1, count);
    const mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const norm = step0 / mag;
    const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag;
    const lo = Math.floor(min / step) * step;
    const hi = Math.ceil(max / step) * step;
    const out = [];
    for (let v = lo; v <= hi + step / 2; v += step) out.push(Math.round(v / step) * step);
    return out;
  }

  function pie(spec, W) {
    const s = (spec.series || [])[0] || {};
    const key = s.dataKey;
    const xKey = spec.xKey || spec.nameKey || "name";
    const rows = (spec.data || []).filter((d) => num(d[key]) > 0);
    const total = rows.reduce((a, d) => a + num(d[key]), 0) || 1;
    const H = 260, cx = 130, cy = 130, r = 110, inner = spec.chartType === "donut" ? 60 : 0;
    let a0 = -Math.PI / 2;
    let out = `<svg xmlns="http://www.w3.org/2000/svg" class="cx-chart" viewBox="0 0 ${W} ${H}" width="100%" role="img">`;
    rows.forEach((d, i) => {
      const a1 = a0 + (num(d[key]) / total) * Math.PI * 2;
      const large = a1 - a0 > Math.PI ? 1 : 0;
      const p = (a, rr) => [cx + rr * Math.cos(a), cy + rr * Math.sin(a)].map((n) => n.toFixed(2)).join(" ");
      const path = inner
        ? `M${p(a0, r)} A${r} ${r} 0 ${large} 1 ${p(a1, r)} L${p(a1, inner)} A${inner} ${inner} 0 ${large} 0 ${p(a0, inner)}Z`
        : `M${cx} ${cy} L${p(a0, r)} A${r} ${r} 0 ${large} 1 ${p(a1, r)}Z`;
      out += `<path d="${path}" fill="${(d.color || d.fill || PALETTE[i % PALETTE.length])}" stroke="#fff" stroke-width="1.5"><title>${esc(d[xKey])}: ${esc(fmt(num(d[key]), s.valueFormat))}</title></path>`;
      a0 = a1;
    });
    rows.forEach((d, i) => {
      const y = 30 + i * 22;
      out += `<rect x="290" y="${y - 10}" width="12" height="12" rx="3" fill="${d.color || d.fill || PALETTE[i % PALETTE.length]}"/><text x="308" y="${y}" font-size="13" fill="currentColor">${esc(d[xKey])} · ${esc(fmt(num(d[key]), s.valueFormat))} (${Math.round((num(d[key]) / total) * 100)}%)</text>`;
    });
    return out + "</svg>";
  }

  function svg(spec) {
    if (!spec || typeof spec !== "object") return "";
    const type = String(spec.chartType || "bar").toLowerCase();
    const W = 640;
    if (type === "pie" || type === "donut") return pie(spec, W);

    const data = Array.isArray(spec.data) ? spec.data : [];
    const pretty = Array.isArray(spec.formattedData) ? spec.formattedData : [];
    const series = (Array.isArray(spec.series) && spec.series.length ? spec.series : Object.keys(data[0] || {}).filter((k) => k !== spec.xKey).map((k) => ({ dataKey: k }))).slice(0, 8);
    const xKey = spec.xKey || "name";
    if (!data.length || !series.length) return "";
    const horizontal = spec.layout === "vertical" || spec.orientation === "horizontal";
    const axes = Array.isArray(spec.axes) ? spec.axes : [];
    const yAxis = axes.find((a) => a && a.dimension === (horizontal ? "x" : "y")) || {};
    const fmtOf = (s) => s.valueFormat || yAxis.valueFormat;

    let vals = [];
    for (const s of series) for (const d of data) if (isFinite(num(d[s.dataKey]))) vals.push(num(d[s.dataKey]));
    let lo = Math.min(0, ...vals);
    let hi = Math.max(...vals, 0);
    let ticks;
    if (Array.isArray(yAxis.ticks) && yAxis.ticks.length) ticks = yAxis.ticks.map((t) => (typeof t === "object" ? t : { value: t }));
    else ticks = niceTicks(lo, hi, 4).map((v) => ({ value: v }));
    if (Array.isArray(yAxis.domain) && yAxis.domain.length === 2 && isFinite(num(yAxis.domain[0])) && isFinite(num(yAxis.domain[1]))) {
      lo = num(yAxis.domain[0]);
      hi = num(yAxis.domain[1]);
    } else {
      lo = Math.min(lo, ...ticks.map((t) => num(t.value)));
      hi = Math.max(hi, ...ticks.map((t) => num(t.value)));
    }
    if (!(hi > lo)) hi = lo + 1;

    const legend = series.length > 1 || series[0].label;
    const top = legend ? 34 : 14, right = 16, bottom = 44;
    const longestTick = Math.max(...ticks.map((t) => String(t.label != null ? t.label : fmt(num(t.value), fmtOf(series[0]))).length));
    const left = horizontal ? Math.min(160, 12 + 7 * Math.max(...data.map((d) => String(d[xKey]).length))) : Math.max(36, 12 + longestTick * 7.5);
    const H = horizontal ? top + bottom + data.length * Math.max(26, series.length * 14 + 10) : 300;
    const pw = W - left - right, ph = H - top - bottom;
    const scale = (v) => (v - lo) / (hi - lo);
    const vx = (v) => left + scale(v) * pw; // horizontal value axis
    const vy = (v) => top + ph - scale(v) * ph; // vertical value axis
    const n = data.length;
    const band = (horizontal ? ph : pw) / n;
    const colorOf = (s, i) => s.color || s.fill || s.stroke || PALETTE[i % PALETTE.length];

    let out = `<svg xmlns="http://www.w3.org/2000/svg" class="cx-chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" font-family="system-ui, sans-serif">`;
    if (spec.title) out += `<title>${esc(spec.title)}</title>`;
    // grid + value labels
    for (const t of ticks) {
      const v = num(t.value);
      if (!isFinite(v) || v < lo - 1e-9 || v > hi + 1e-9) continue;
      const label = t.label != null ? t.label : fmt(v, fmtOf(series[0]));
      if (horizontal) out += `<line x1="${vx(v).toFixed(1)}" x2="${vx(v).toFixed(1)}" y1="${top}" y2="${top + ph}" stroke="#e5e7eb"/><text x="${vx(v).toFixed(1)}" y="${top + ph + 18}" text-anchor="middle" font-size="12" fill="#6b7280">${esc(label)}</text>`;
      else out += `<line x1="${left}" x2="${left + pw}" y1="${vy(v).toFixed(1)}" y2="${vy(v).toFixed(1)}" stroke="#e5e7eb"/><text x="${left - 8}" y="${(vy(v) + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="#6b7280">${esc(label)}</text>`;
    }
    // category labels
    data.forEach((d, i) => {
      const c = (i + 0.5) * band;
      const lab = esc(d[xKey]);
      if (horizontal) out += `<text x="${left - 8}" y="${(top + c + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="#374151">${lab}</text>`;
      else out += `<text x="${(left + c).toFixed(1)}" y="${top + ph + 18}" text-anchor="middle" font-size="12" fill="#374151">${lab}</text>`;
    });
    // series
    const bars = series.map((s, i) => ({ s, i })).filter(({ s }) => (s.type || type) === "bar" || ((s.type || type) !== "line" && (s.type || type) !== "area" && (s.type || type) !== "scatter"));
    const zero = Math.max(lo, Math.min(hi, 0));
    bars.forEach(({ s, i }, bi) => {
      const inner = band * 0.72;
      const w = inner / bars.length;
      data.forEach((d, j) => {
        const v = num(d[s.dataKey]);
        if (!isFinite(v)) return;
        const shown = pretty[j] && pretty[j][s.dataKey] != null ? pretty[j][s.dataKey] : fmt(v, fmtOf(s));
        const off = j * band + (band - inner) / 2 + bi * w;
        if (horizontal) {
          const x0 = vx(Math.min(zero, v)), x1 = vx(Math.max(zero, v));
          out += `<rect x="${x0.toFixed(1)}" y="${(top + off).toFixed(1)}" width="${Math.max(1, x1 - x0).toFixed(1)}" height="${(w - 2).toFixed(1)}" rx="3" fill="${colorOf(s, i)}"><title>${esc(d[xKey])}: ${esc(shown)}</title></rect>`;
          out += `<text x="${(x1 + 5).toFixed(1)}" y="${(top + off + w / 2 + 4).toFixed(1)}" font-size="11.5" fill="#374151">${esc(shown)}</text>`;
        } else {
          const y0 = vy(Math.max(zero, v)), y1 = vy(Math.min(zero, v));
          out += `<rect x="${(left + off + 1).toFixed(1)}" y="${y0.toFixed(1)}" width="${Math.max(1, w - 2).toFixed(1)}" height="${Math.max(1, y1 - y0).toFixed(1)}" rx="3" fill="${colorOf(s, i)}"><title>${esc(d[xKey])}: ${esc(shown)}</title></rect>`;
          if (n * bars.length <= 16) out += `<text x="${(left + off + w / 2).toFixed(1)}" y="${(y0 - 6).toFixed(1)}" text-anchor="middle" font-size="11.5" fill="#374151">${esc(shown)}</text>`;
        }
      });
    });
    series.forEach((s, i) => {
      const t = s.type || type;
      if (t !== "line" && t !== "area" && t !== "scatter") return;
      const pts = data.map((d, j) => [left + (j + 0.5) * band, vy(num(d[s.dataKey])), d, j]).filter((p) => isFinite(p[1]));
      if (!pts.length) return;
      const line = pts.map((p, k) => (k ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
      if (t === "area") out += `<path d="${line}L${pts[pts.length - 1][0].toFixed(1)} ${vy(zero).toFixed(1)}L${pts[0][0].toFixed(1)} ${vy(zero).toFixed(1)}Z" fill="${colorOf(s, i)}" fill-opacity=".18"/>`;
      if (t !== "scatter") out += `<path d="${line}" fill="none" stroke="${colorOf(s, i)}" stroke-width="2.5" stroke-linejoin="round"/>`;
      for (const [x, y, d, j] of pts) {
        const shown = pretty[j] && pretty[j][s.dataKey] != null ? pretty[j][s.dataKey] : fmt(num(d[s.dataKey]), fmtOf(s));
        out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${t === "scatter" ? 4.5 : 3.5}" fill="${colorOf(s, i)}"><title>${esc(d[xKey])}: ${esc(shown)}</title></circle>`;
      }
    });
    // axis line
    if (horizontal) out += `<line x1="${vx(zero)}" x2="${vx(zero)}" y1="${top}" y2="${top + ph}" stroke="#9ca3af"/>`;
    else out += `<line x1="${left}" x2="${left + pw}" y1="${vy(zero).toFixed(1)}" y2="${vy(zero).toFixed(1)}" stroke="#9ca3af"/>`;
    // legend
    if (legend) {
      let x = left;
      series.forEach((s, i) => {
        const label = s.label || s.name || s.dataKey;
        out += `<rect x="${x}" y="10" width="12" height="12" rx="3" fill="${colorOf(s, i)}"/><text x="${x + 17}" y="20.5" font-size="12.5" fill="#374151">${esc(label)}</text>`;
        x += 30 + String(label).length * 7;
      });
    }
    return out + "</svg>";
  }

  root.CX_CHART = { svg };
})(typeof window !== "undefined" ? window : globalThis);
