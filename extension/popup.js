chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  const msg = document.getElementById("msg");
  const go = document.getElementById("go");
  const ok = tab && /^https:\/\/(chatgpt\.com|chat\.openai\.com)\/.*\/?c\/[0-9a-f-]{36}/i.test(tab.url || "");
  if (!ok) {
    msg.textContent = "Open a ChatGPT chat, then click this button again.";
    return;
  }
  msg.textContent = "Opens a preview where you can download HTML, PDF or Markdown.";
  go.disabled = false;
  go.addEventListener("click", () => {
    chrome.tabs.create({ url: chrome.runtime.getURL("export.html?tab=" + tab.id), index: tab.index + 1 });
    window.close();
  });
});
