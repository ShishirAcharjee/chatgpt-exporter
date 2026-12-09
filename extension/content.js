// Bridge between the export tab (extension page) and page.js (inside ChatGPT).

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (!msg) return;

  if (msg.type === "cx-ping") {
    reply({ ok: true, inChat: /\/c\/([0-9a-f-]{36})/i.test(location.pathname), url: location.pathname, title: document.title });
    return;
  }

  let forward;
  if (msg.type === "cx-export") forward = { type: "export", opts: msg.opts || {} };
  else if (msg.type === "cx-asset") forward = { type: "asset", asset: msg.asset };
  else return;

  const reqId = Math.random().toString(36).slice(2);
  function onMessage(e) {
    if (e.source !== window || !e.data || e.data.source !== "cx-page" || e.data.reqId !== reqId) return;
    if (e.data.type === "progress") {
      chrome.runtime.sendMessage({ type: "cx-progress", text: e.data.text }).catch(() => {});
    } else if (e.data.type === "result") {
      window.removeEventListener("message", onMessage);
      reply({ ok: true, data: e.data.data });
    } else if (e.data.type === "error") {
      window.removeEventListener("message", onMessage);
      reply({ ok: false, error: e.data.error });
    }
  }
  window.addEventListener("message", onMessage);
  window.postMessage({ source: "cx-ui", reqId, ...forward }, location.origin);
  return true; // reply comes later
});
