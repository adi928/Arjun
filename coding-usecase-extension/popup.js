const statusEl = document.getElementById("api-status");
const dotEl = document.getElementById("status-dot");
const textEl = document.getElementById("status-text");
const optionsBtn = document.getElementById("open-options-btn");

browser.storage.local.get("apiKey").then(({ apiKey }) => {
  if (apiKey) {
    statusEl.className = "api-status ok";
    dotEl.className = "dot green";
    textEl.textContent = "API key configured";
  } else {
    statusEl.className = "api-status missing";
    dotEl.className = "dot amber";
    textEl.textContent = "API key not set — add it in Settings";
  }
});

optionsBtn.addEventListener("click", () => {
  browser.runtime.openOptionsPage();
});
