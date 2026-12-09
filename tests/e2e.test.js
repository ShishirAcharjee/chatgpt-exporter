// End-to-end test: loads the real extension in Chromium against a fake ChatGPT that serves a
// made-up demo chat, then checks the preview, the HTML / Markdown downloads and the warnings.
//
//   npm install            (installs Playwright)
//   npx playwright install chromium
//   npm test               (add  -- --screenshots  to refresh the pictures in docs/)

const { chromium } = require("playwright");
const assert = require("assert/strict");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

const EXT = path.resolve(__dirname, "..", "extension");
const DOCS = path.resolve(__dirname, "..", "docs");
const SHOTS = process.argv.includes("--screenshots");
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), "cx-e2e-"));
// Chrome derives an unpacked extension's id from its folder path.
const extId = [...crypto.createHash("sha256").update(EXT).digest("hex").slice(0, 32)].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join("");
const PNG = fs.readFileSync(path.join(EXT, "icons", "icon128.png"));
const CID = "11111111-2222-3333-4444-555555555555";
const t0 = 1765000000;

// ---------- a small interactive answer, written the way ChatGPT stores them ----------
const WIDGET_CODE = `DIL.render(__dil.jsx(()=>{const C=DIL.useConstants();
const X=[[1,2,0,1],[0,1,3,1],[2,1,0,2],[1,0,1,3]];
const [step,setStep]=DIL.useState(0,{key:"step"});
const r=Math.floor(step/3), c=step%3;
const out=(i,j)=>X[i][j]-X[i][j+1]-X[i+1][j]+X[i+1][j+1];
return __dil.jsx(__dil.Fragment,null,
 __dil.jsx("title",{"size":"xl"},C["0"]),
 __dil.jsx("box",{"gap":1},
  __dil.jsx("row",{"align":"center"},__dil.jsx("caption",null,"Course progress"),__dil.jsx("spacer",null),__dil.jsx("caption",null,"3 of 10 lessons")),
  __dil.jsx("box",{"height":7,"radius":"full","background":"surface-tertiary"},__dil.jsx("box",{"height":7,"radius":"full","background":"#16a34a","width":"30%"}))),
 __dil.jsx("text",null,C["1"],__dil.jsx("bold",null,"kernel"),C["2"],__dil.jsx(Cite,{"ref":"turn1search0","__resolutionId":"cite-1"})),
 __dil.jsx(AsyncImageGroup,{"query":["convolution kernel diagram","feature map example","edge detection filter"],"layout":"bento","aspectRatio":"3:4","__resolutionId":"grp-1"}),
 __dil.jsx(AsyncImage,{"query":"a picture nobody found","aspectRatio":"16:9","__resolutionId":"img-none"}),
 __dil.jsx("text",null,__dil.jsx(Entity,{"value":"MNIST","category":"other","disambig":"Handwritten digit dataset","__resolutionId":"ent-1"})," is a classic dataset."),
 __dil.jsx("card",{"gap":3},
  __dil.jsx("row",null,__dil.jsx("title",{"size":"md"},"Kernel position ",step+1," of 9"),__dil.jsx("spacer",null),__dil.jsx("caption",null,"(",r,", ",c,")")),
  __dil.jsx("svg",{"viewBox":"0 0 300 130","width":"100%"},
   X.map((row,i)=>row.map((v,j)=>__dil.jsx(__dil.Fragment,null,
    __dil.jsx("rect",{"x":10+j*28,"y":10+i*28,"width":28,"height":28,"fill":(i>=r&&i<r+2&&j>=c&&j<c+2)?"#93c5fd":"#f1f5f9","stroke":"#94a3b8","strokeWidth":0.8}),
    __dil.jsx("text",{"x":24+j*28,"y":29+i*28,"textAnchor":"middle","fontSize":13,"fill":"currentColor"},v)))),
   __dil.jsx("text",{"x":150,"y":72,"fontSize":20,"textAnchor":"middle","fill":"currentColor"},"→"),
   [0,1,2].map(i=>[0,1,2].map(j=>__dil.jsx(__dil.Fragment,null,
    __dil.jsx("rect",{"x":180+j*34,"y":14+i*34,"width":34,"height":34,"fill":i*3+j===step?"#86efac":i*3+j<step?"#dcfce7":"#ffffff","stroke":"#94a3b8","strokeWidth":0.8}),
    i*3+j<=step?__dil.jsx("text",{"x":197+j*34,"y":36+i*34,"textAnchor":"middle","fontSize":13,"fill":"currentColor"},out(i,j)):null)))),
  __dil.jsx("math",{"block":true,"value":"Y_{"+r+","+c+"}="+out(r,c)}),
  __dil.jsx("slider",{"min":0,"max":8,"step":1,"value":step,"onChange":setStep}),
  __dil.jsx("row",null,
   __dil.jsx("button",{"variant":"outline","color":"secondary","disabled":step===0,"onClick":()=>setStep(step-1)},__dil.jsx("icon",{"name":"chevron-left","size":"sm"})," Previous"),
   __dil.jsx("spacer",null),
   __dil.jsx("button",{"disabled":step===8,"onClick":()=>setStep(step+1)},"Next ",__dil.jsx("icon",{"name":"chevron-right","size":"sm"})))),
 __dil.jsx("text",null,C["3"]),
 __dil.jsx("__chatgptClientDefinedWidget",{"key":"cdw:0","invocationId":"chart-1"}),
 __dil.jsx("card",{"gap":2},
  __dil.jsx("row",{"align":"center"},__dil.jsx("icon",{"name":"file-code","size":"3xl","color":"secondary"}),
   __dil.jsx("box",{"flex":1,"gap":0},__dil.jsx("text",null,__dil.jsx("bold",null,"kernel.py")),__dil.jsx("caption",null,"The sliding-kernel code")),
   __dil.jsx("icon",{"name":step>0?"circle-dashed":"lock","color":"secondary"})),
  __dil.jsx("text",null,__dil.jsx(Link,{"url":"sandbox:/mnt/data/kernel.py","title":"Download the code","__resolutionId":"link-1"}))));
},{"key":"body:1"}));`;

const chart = {
  chartType: "bar", xKey: "size",
  series: [{ dataKey: "ops", label: "Multiply-adds", valueFormat: "compact" }],
  data: [{ size: "32 × 32", ops: 884736 }, { size: "64 × 64", ops: 3538944 }, { size: "128 × 128", ops: 14155776 }],
};

const messages = [
  { id: "u1", author: { role: "user" }, create_time: t0, content: { content_type: "multimodal_text", parts: [{ content_type: "image_asset_pointer", asset_pointer: "sediment://file_userphoto" }, "Explain how a kernel slides over an image, and give me the numbers as a spreadsheet."] }, metadata: { attachments: [{ id: "file-notes", name: "my notes.pdf", mime_type: "application/pdf", size: 5 }, { id: "file_userphoto", name: "photo.png", mime_type: "image/png" }] } },
  {
    id: "a1", author: { role: "assistant" }, recipient: "all", create_time: t0 + 1,
    content: { content_type: "text", parts: ["(interactive answer)"] },
    metadata: {
      model_dil_v2: {
        code: WIDGET_CODE,
        constants: { 0: "Sliding a kernel over an image", 1: "A small matrix called a ", 2: " moves across the image. At each position it multiplies and adds.", 3: "The cost grows quickly with image size:" },
        fallbackMarkdown: "# Sliding a kernel over an image\n\n\uE200entity\uE202[\"other\",\"Convolution\",\"An operation\"]\uE201 slides a small matrix called a **kernel** across the image. \uE200cite\uE202turn1search0\uE201\n\nRead more: \uE200url\uE202Example Docs\uE202https://example.org/convolution\uE201\n\n\uE200image_group\uE202{\"query\":[\"a picture nobody found\"]}\uE201\n\n> **Slider**\n> Current value unavailable.",
        clientDefinedWidgets: { "chart-1": { status: "resolved", refIndex: 0 } },
        requiredComponents: ["Link", "Cite", "Entity", "AsyncImage", "AsyncImageGroup"],
        appData: { opGenui: { componentResults: {
          "link-1": { status: "resolved", componentName: "Link", state: { url: "sandbox:/mnt/data/kernel.py", title: "Download the code" } },
          "cite-1": { status: "resolved", componentName: "Cite", state: { items: [{ url: "https://example.org/convolution", title: "Convolution", source_label: "Example Docs", ref_id: "turn1search0" }, { url: "https://example.org/kernels", title: "Kernels", source_label: "Example Docs" }] } },
          "ent-1": { status: "resolved", componentName: "Entity", state: { value: "MNIST" } },
          "grp-1": { status: "resolved", componentName: "AsyncImageGroup", state: { layout: "bento", images: [1, 2, 3].map((n) => ({ url: "https://example.org/page" + n, thumbnail_url: "https://images.openai.com/thumb" + n + "?purpose=inline", title: "Picture " + n, image_search_query: "convolution kernel diagram" })) } },
          "img-none": { status: "resolved", componentName: "AsyncImage", state: { images: [] } },
        } } },
      },
      content_references: [{ type: "client_defined_widget", category: "visualization", data: { content: chart, language: "recharts-json", widget_type: "charts_widget_v2" }, matched_text: "" }],
    },
  },
  { id: "a2", author: { role: "assistant" }, recipient: "python", create_time: t0 + 2, content: { content_type: "code", text: "plt.plot(x, y)" }, metadata: {} },
  { id: "t2", author: { role: "tool", name: "python" }, create_time: t0 + 3, content: { content_type: "multimodal_text", parts: [{ content_type: "image_asset_pointer", asset_pointer: "file-service://file-chart1" }] }, metadata: {} },
  { id: "a3", author: { role: "assistant" }, recipient: "all", create_time: t0 + 4, content: { content_type: "text", parts: ["Here is the [spreadsheet](sandbox:/mnt/data/kernel results.xlsx). An older [log file](sandbox:/mnt/data/old.txt) has expired.\n\nThe formula: \\(Y_{i,j}=\\sum_m\\sum_n X_{i+m,j+n}K_{m,n}\\)"] }, metadata: {} },
  { id: "u2", author: { role: "user" }, create_time: t0 + 5, content: { content_type: "text", parts: ["Draw a picture of a robot and write a short study plan."] }, metadata: {} },
  { id: "t3", author: { role: "tool", name: "image_gen" }, create_time: t0 + 6, content: { content_type: "multimodal_text", parts: [{ content_type: "image_asset_pointer", asset_pointer: "sediment://file_robot", metadata: { generation: { gen_id: "g1" } } }] }, metadata: {} },
  { id: "t4", author: { role: "tool", name: "myfiles_browser" }, create_time: t0 + 6.5, content: { content_type: "multimodal_text", parts: [{ content_type: "image_asset_pointer", asset_pointer: "file-service://file-internal" }] }, metadata: {} },
  { id: "a4", author: { role: "assistant" }, recipient: "canmore.create_textdoc", create_time: t0 + 7, content: { content_type: "code", text: JSON.stringify({ name: "Plan", type: "document", content: "# Draft" }) }, metadata: {} },
  { id: "t5", author: { role: "tool", name: "canmore.create_textdoc" }, create_time: t0 + 8, content: { content_type: "text", parts: ["ok"] }, metadata: { canvas: { textdoc_id: "doc1" } } },
];

// ---------- fake ChatGPT ----------
async function fakeChatGPT(ctx, seen) {
  await ctx.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    const auth = route.request().headers().authorization;
    const json = (o, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(o) });
    if (u.hostname === "chatgpt.com") {
      if (u.pathname.startsWith("/c/")) return route.fulfill({ contentType: "text/html", body: "<title>Demo chat</title>chat" });
      if (u.pathname === "/api/auth/session") return json({ accessToken: "TOKEN" });
      if (u.pathname.startsWith("/backend-api") && auth !== "Bearer TOKEN") return json({ detail: "no auth" }, 401);
      if (u.pathname === `/backend-api/conversations/${CID}`) return json({ title: "Demo: how convolution works", messages, page_info: { has_previous_page: false } });
      if (u.pathname.endsWith("/textdocs")) return json([{ id: "doc1", title: "Study plan", content: "# Study plan\n\n1. Kernels\n2. Padding and stride\n3. Pooling" }]);
      const m = u.pathname.match(/^\/backend-api\/files\/download\/(.+)$/);
      if (m) {
        const id = decodeURIComponent(m[1]);
        if (id.startsWith("file_") && !u.searchParams.get("conversation_id")) return json({ detail: "need conversation" }, 404);
        if (id === "file-notes") return json({ download_url: "/backend-api/estuary/content?id=file-notes" });
        return json({ download_url: `https://files.oaiusercontent.com/${id}` });
      }
      if (u.pathname === "/backend-api/estuary/content") return route.fulfill({ contentType: "application/pdf", body: "%PDF-" });
      if (u.pathname.endsWith("/interpreter/download")) {
        if (u.searchParams.get("sandbox_path") === "/mnt/data/kernel results.xlsx") return json({ download_url: "https://files.oaiusercontent.com/xlsx" });
        if (u.searchParams.get("sandbox_path") === "/mnt/data/kernel.py") return json({ download_url: "https://files.oaiusercontent.com/py" });
        return json({ detail: "Code interpreter session expired" }, 404);
      }
      return json({}, 404);
    }
    if (u.hostname === "files.oaiusercontent.com") {
      seen.push(u.pathname + (route.request().headers().cookie ? " (with cookies!)" : ""));
      const file = { "/xlsx": "PK-demo", "/py": "import numpy as np\n" }[u.pathname];
      return route.fulfill({ headers: { "access-control-allow-origin": "*", "content-type": file ? "application/octet-stream" : "image/png" }, body: file ? Buffer.from(file) : PNG });
    }
    if (u.hostname === "images.openai.com") return route.fulfill({ headers: { "access-control-allow-origin": "*", "content-type": "image/png" }, body: PNG });
    if (u.protocol === "chrome-extension:") return route.continue();
    return route.abort();
  });
}

// The text version ChatGPT keeps (used for Markdown): names, links and sources must survive.
function checkTextVersion() {
  const E = EXT + "/";
  global.window = global;
  global.marked = require(E + "vendor/marked.umd.js");
  global.katex = require(E + "vendor/katex.min.js");
  require(E + "charts.js");
  require(E + "render.js");
  const md = global.CX_RENDER.toMarkdown({ title: "Demo", messages, images: {}, files: {} }, { images: true, files: true, widgets: false }, () => null, null);
  assert.doesNotMatch(md, /[\uE000-\uF8FF]/, "hidden markers left in Markdown");
  assert.match(md, /Convolution slides a small matrix/);
  assert.match(md, /\(\[Example Docs\]\(<https:\/\/example\.org\/convolution>\)\)/);
  assert.match(md, /Read more: \[Example Docs\]\(<https:\/\/example\.org\/convolution>\)/);
  assert.deepEqual(global.CX_RENDER.diagnose({ messages }), [], "the demo chat should give no warnings");
}

async function main() {
  checkTextVersion();
  const ctx = await chromium.launchPersistentContext("", {
    headless: true, channel: "chromium", viewport: { width: 1200, height: 860 }, deviceScaleFactor: SHOTS ? 2 : 1,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  const storage = [];
  await fakeChatGPT(ctx, storage);
  const chat = await ctx.newPage();
  await chat.goto(`https://chatgpt.com/c/${CID}`);
  await chat.waitForTimeout(800);

  const ex = await ctx.newPage();
  await ex.goto(`chrome-extension://${extId}/export.html`);
  const tabId = await ex.evaluate(async () => {
    for (const t of await chrome.tabs.query({})) {
      try {
        const r = await chrome.tabs.sendMessage(t.id, { type: "cx-ping" });
        if (r && r.inChat) return t.id;
      } catch {}
    }
    return null;
  });
  assert.ok(tabId, "extension did not attach to the chat tab");
  await ex.goto(`chrome-extension://${extId}/export.html?tab=${tabId}`);
  await ex.waitForFunction(() => !document.getElementById("btnHtml").disabled, null, { timeout: 30000 });
  await ex.waitForTimeout(1500);

  const statusText = await ex.textContent("#status");
  assert.match(statusText, /6 images · 3 files/, "status: " + statusText);
  assert.ok(storage.length && storage.every((s) => !s.includes("cookies")), "file storage must be fetched without cookies");

  // warnings: only the normal "expired" note, shown as a mild (grey) panel
  const warn = await ex.evaluate(() => ({ shown: !document.getElementById("warn").hidden, cls: document.getElementById("warn").className, items: [...document.querySelectorAll("#warnList li")].map((l) => l.textContent) }));
  assert.equal(warn.shown, true);
  assert.equal(warn.cls, "mild");
  assert.equal(warn.items.length, 1);
  assert.match(warn.items[0], /old\.txt/);

  // preview: the widget runs
  const preview = ex.frames().find((f) => f.url() === "about:srcdoc");
  assert.ok(preview, "preview frame missing");
  assert.equal(await preview.locator(".dil-live").count(), 1);
  assert.equal(await preview.locator("svg.cx-chart").count(), 1);
  if (SHOTS) await ex.screenshot({ path: path.join(DOCS, "export-page.png") });
  await preview.locator("button.dil-btn", { hasText: "Next" }).click();
  assert.match(await preview.locator(".dil-card").first().innerText(), /Kernel position 2 of 9/);
  // ChatGPT's Link component: a file GPT made, built into the file; Lucide icons drawn
  assert.equal(await preview.locator('.dil-live a.dil-link[download="kernel.py"]').count(), 1);
  assert.ok((await preview.locator(".dil-live svg.dil-icon").count()) >= 4);
  // source pill and highlighted term
  assert.equal(await preview.locator('.dil-cite[href="https://example.org/convolution"]').textContent(), "Example Docs+1");
  assert.equal(await preview.locator(".dil-entity").getAttribute("title"), "Handwritten digit dataset");
  // picture collage (bento) and a picture ChatGPT itself didn't find (left out quietly)
  assert.equal(await preview.locator(".dil-igroup-bento img").count(), 3);
  assert.equal(await preview.locator(".dil-aimg-missing").count(), 0);

  // HTML download works on its own, offline
  const [dl] = await Promise.all([ex.waitForEvent("download"), ex.click("#btnHtml")]);
  const htmlPath = path.join(OUT, "demo.html");
  await dl.saveAs(htmlPath);
  const html = fs.readFileSync(htmlPath, "utf8");
  assert.match(html, /Content-Security-Policy/);
  assert.match(html, /download="kernel results\.xlsx"/);
  assert.match(html, /download="my notes\.pdf"/);
  assert.match(html, /Study plan/);
  assert.doesNotMatch(html, /file-internal/, "internal tool images must be left out");

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  const net = [];
  const errors = [];
  page.on("request", (r) => /^https?:/.test(r.url()) && net.push(r.url()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("file://" + htmlPath);
  await page.waitForTimeout(600);
  const card = page.locator(".dil-card").first();
  for (let i = 0; i < 4; i++) await card.locator("button.dil-btn", { hasText: "Next" }).click();
  assert.match(await card.innerText(), /Kernel position 5 of 9/);
  await card.locator("input.dil-slider").fill("8");
  assert.match(await card.innerText(), /Kernel position 9 of 9/);
  assert.deepEqual(errors, []);
  assert.deepEqual(await page.evaluate(() => window.CXDIL.issues()), [], "the widget player reported problems");
  assert.deepEqual(net, [], "the exported file must not contact any server");
  if (SHOTS) {
    await card.locator("input.dil-slider").fill("4");
    await page.locator(".dil-live").screenshot({ path: path.join(DOCS, "interactive-widget.png") });
  }
  await browser.close();

  // Markdown zip contains the files
  const [md] = await Promise.all([ex.waitForEvent("download"), ex.click("#btnMd")]);
  assert.match(md.suggestedFilename(), /\(markdown\)\.zip$/);

  await ctx.close();
  console.log("All checks passed.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
