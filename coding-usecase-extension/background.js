const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";

// Open options page from content script request
browser.runtime.onMessage.addListener((message) => {
  if (message.type === "OPEN_OPTIONS") {
    browser.runtime.openOptionsPage();
  }
});

// Create context menu item on install
browser.runtime.onInstalled.addListener(() => {
  browser.contextMenus.create({
    id: "find-usecase",
    title: "Find Real-World Use Case",
    contexts: ["selection"],
  });
});

// Handle context menu click
browser.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "find-usecase") return;

  const selectedText = info.selectionText?.trim();
  if (!selectedText) return;

  // Tell content script to show the loading panel
  try {
    await browser.tabs.sendMessage(tab.id, {
      type: "SHOW_LOADING",
      selectedText,
    });
  } catch (e) {
    // Content script may not be injected on restricted pages
    browser.notifications.create({
      type: "basic",
      iconUrl: "icons/icon48.svg",
      title: "Coding Use Case Finder",
      message: "Cannot run on this page. Try on a regular web page.",
    });
    return;
  }

  try {
    const result = await analyzeWithClaude(selectedText);
    browser.tabs.sendMessage(tab.id, { type: "SHOW_RESULT", result });
  } catch (error) {
    browser.tabs.sendMessage(tab.id, {
      type: "SHOW_ERROR",
      error: error.message,
    });
  }
});

async function analyzeWithClaude(text) {
  const { apiKey } = await browser.storage.local.get("apiKey");

  if (!apiKey) {
    throw new Error(
      "API key not set. Click the extension icon or go to Options to add your Anthropic API key."
    );
  }

  const prompt = `You are an expert software engineer and computer science educator.

A user has selected the following text from a web page:

<selected_text>
${text}
</selected_text>

Your task:
1. First, determine if this text describes or names a programming/coding problem or algorithm (e.g., Two Sum, Binary Search, Graph traversal, Dynamic Programming problems, data structure operations, etc.).

2. If it IS a coding problem or algorithm:
   - Briefly explain what the problem asks for in plain English (1-2 sentences).
   - Provide 2-3 concrete, vivid real-world use cases where this exact algorithm or problem-solving pattern is applied in production systems or everyday software. Be specific — name the industry, system, or product.
   - For each use case, explain WHY this algorithm/pattern is the right fit.
   - Format your response as JSON with this exact structure:
     {
       "isCodingProblem": true,
       "problemName": "<canonical name>",
       "problemSummary": "<1-2 sentence plain-English explanation>",
       "useCases": [
         {
           "title": "<use case title>",
           "industry": "<industry or domain>",
           "description": "<2-3 sentences describing the use case and why this algorithm fits>"
         }
       ]
     }

3. If it is NOT a coding problem or algorithm, respond with:
   {
     "isCodingProblem": false,
     "reason": "<brief explanation of what the text actually is>"
   }

Respond with ONLY the JSON object — no markdown, no code blocks, no extra text.`;

  const response = await fetch(ANTHROPIC_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-opus-4-6",
      max_tokens: 2048,
      thinking: { type: "adaptive" },
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const msg = err?.error?.message || `HTTP ${response.status}`;
    if (response.status === 401) throw new Error("Invalid API key. Please check your key in Options.");
    if (response.status === 429) throw new Error("Rate limit reached. Please wait a moment and try again.");
    throw new Error(`Claude API error: ${msg}`);
  }

  const data = await response.json();

  // Extract the text block (skip thinking blocks)
  const textBlock = data.content?.find((b) => b.type === "text");
  if (!textBlock) throw new Error("No response from Claude.");

  try {
    return JSON.parse(textBlock.text.trim());
  } catch {
    throw new Error("Could not parse Claude's response. Please try again.");
  }
}
