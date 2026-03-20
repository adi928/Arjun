const keyInput = document.getElementById("api-key");
const saveBtn = document.getElementById("save-btn");
const clearBtn = document.getElementById("clear-btn");
const toggleBtn = document.getElementById("toggle-key");
const statusEl = document.getElementById("status");

// Load saved key on open
browser.storage.local.get("apiKey").then(({ apiKey }) => {
  if (apiKey) keyInput.value = apiKey;
});

// Toggle key visibility
toggleBtn.addEventListener("click", () => {
  keyInput.type = keyInput.type === "password" ? "text" : "password";
  toggleBtn.textContent = keyInput.type === "password" ? "👁" : "🙈";
});

saveBtn.addEventListener("click", async () => {
  const key = keyInput.value.trim();

  if (!key) {
    showStatus("Please enter an API key.", "error");
    return;
  }

  if (!key.startsWith("sk-ant-")) {
    showStatus("That doesn't look like an Anthropic API key (should start with sk-ant-).", "error");
    return;
  }

  await browser.storage.local.set({ apiKey: key });
  showStatus("API key saved successfully!", "success");
});

clearBtn.addEventListener("click", async () => {
  await browser.storage.local.remove("apiKey");
  keyInput.value = "";
  showStatus("API key cleared.", "success");
});

function showStatus(message, type) {
  statusEl.textContent = message;
  statusEl.className = `status ${type}`;
  setTimeout(() => {
    statusEl.className = "status";
  }, 3500);
}
