// Inject the panel only once
let panel = null;

function getOrCreatePanel() {
  if (panel && document.body.contains(panel)) return panel;

  panel = document.createElement("div");
  panel.id = "cuf-panel";
  panel.innerHTML = `
    <div id="cuf-backdrop"></div>
    <div id="cuf-modal" role="dialog" aria-modal="true" aria-labelledby="cuf-title">
      <div id="cuf-header">
        <div id="cuf-logo">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
        <span id="cuf-title">Real-World Use Case Finder</span>
        <button id="cuf-close" aria-label="Close">&times;</button>
      </div>
      <div id="cuf-body"></div>
    </div>
  `;

  document.body.appendChild(panel);

  panel.querySelector("#cuf-close").addEventListener("click", closePanel);
  panel.querySelector("#cuf-backdrop").addEventListener("click", closePanel);
  document.addEventListener("keydown", onKeyDown);

  return panel;
}

function onKeyDown(e) {
  if (e.key === "Escape") closePanel();
}

function closePanel() {
  if (panel) {
    panel.classList.remove("cuf-visible");
    document.removeEventListener("keydown", onKeyDown);
  }
}

function showPanel(bodyHTML) {
  const p = getOrCreatePanel();
  p.querySelector("#cuf-body").innerHTML = bodyHTML;
  // Force reflow then animate in
  requestAnimationFrame(() => {
    requestAnimationFrame(() => p.classList.add("cuf-visible"));
  });
}

function escapeHTML(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Listen for messages from background script
browser.runtime.onMessage.addListener((message) => {
  if (message.type === "SHOW_LOADING") {
    showPanel(`
      <div class="cuf-selected-text">"${escapeHTML(message.selectedText.slice(0, 200))}${message.selectedText.length > 200 ? "…" : ""}"</div>
      <div class="cuf-loading">
        <div class="cuf-spinner"></div>
        <p>Analyzing with Claude…</p>
      </div>
    `);
  }

  if (message.type === "SHOW_RESULT") {
    const result = message.result;

    if (!result.isCodingProblem) {
      showPanel(`
        <div class="cuf-not-coding">
          <div class="cuf-icon cuf-icon-info">ℹ️</div>
          <h3>Not a Coding Problem</h3>
          <p>${escapeHTML(result.reason || "The selected text does not appear to describe a programming problem or algorithm.")}</p>
        </div>
      `);
      return;
    }

    const useCasesHTML = (result.useCases || [])
      .map(
        (uc, i) => `
      <div class="cuf-usecase">
        <div class="cuf-usecase-header">
          <span class="cuf-usecase-num">${i + 1}</span>
          <div>
            <div class="cuf-usecase-title">${escapeHTML(uc.title)}</div>
            <div class="cuf-usecase-industry">${escapeHTML(uc.industry)}</div>
          </div>
        </div>
        <p class="cuf-usecase-desc">${escapeHTML(uc.description)}</p>
      </div>
    `
      )
      .join("");

    showPanel(`
      <div class="cuf-problem-badge">
        <span class="cuf-badge-label">Problem Identified</span>
        <span class="cuf-problem-name">${escapeHTML(result.problemName)}</span>
      </div>
      <p class="cuf-problem-summary">${escapeHTML(result.problemSummary)}</p>
      <div class="cuf-section-label">Real-World Applications</div>
      <div class="cuf-usecases">${useCasesHTML}</div>
    `);
  }

  if (message.type === "SHOW_ERROR") {
    showPanel(`
      <div class="cuf-error">
        <div class="cuf-icon">⚠️</div>
        <h3>Something went wrong</h3>
        <p>${escapeHTML(message.error)}</p>
        <a href="#" id="cuf-open-options">Open Options to set API key →</a>
      </div>
    `);

    const optLink = document.getElementById("cuf-open-options");
    if (optLink) {
      optLink.addEventListener("click", (e) => {
        e.preventDefault();
        browser.runtime.sendMessage({ type: "OPEN_OPTIONS" });
      });
    }
  }
});
