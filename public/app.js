// ── Elements ──────────────────────────────────────────
const tabUrl = document.getElementById("tab-url");
const tabFile = document.getElementById("tab-file");
const panelUrl = document.getElementById("panel-url");
const panelFile = document.getElementById("panel-file");

const urlInput = document.getElementById("url-input");
const btnUrlSearch = document.getElementById("btn-url-search");

const dropZone = document.getElementById("drop-zone");
const fileInput = document.getElementById("file-input");
const filePreview = document.getElementById("file-preview");
const previewImg = document.getElementById("preview-img");
const fileName = document.getElementById("file-name");
const fileSize = document.getElementById("file-size");
const btnFileSearch = document.getElementById("btn-file-search");
const btnClear = document.getElementById("btn-clear");

const statusBar = document.getElementById("status-bar");
const statusText = document.getElementById("status-text");

const resultsSection = document.getElementById("results-section");
const resultCount = document.getElementById("result-count");
const resultTime = document.getElementById("result-time");
const phashBadge = document.getElementById("result-phash");
const phashVal = document.getElementById("phash-val");
const providerBadges = document.getElementById("provider-badges");
const resultsGrid = document.getElementById("results-grid");
const providerLinkRow = document.getElementById("provider-link-row");

const errorBox = document.getElementById("error-box");
const errorMsg = document.getElementById("error-msg");

// ── Tab switching ─────────────────────────────────────
tabUrl.addEventListener("click", () => switchTab("url"));
tabFile.addEventListener("click", () => switchTab("file"));

function switchTab(tab) {
  tabUrl.classList.toggle("active", tab === "url");
  tabFile.classList.toggle("active", tab === "file");
  panelUrl.classList.toggle("active", tab === "url");
  panelFile.classList.toggle("active", tab === "file");
}

// ── File handling ─────────────────────────────────────
let selectedFile = null;

dropZone.addEventListener("click", () => fileInput.click());
dropZone.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("dragover"); });
dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("dragover");
  const f = e.dataTransfer.files[0];
  if (f) setFile(f);
});
fileInput.addEventListener("change", () => {
  if (fileInput.files[0]) setFile(fileInput.files[0]);
});
btnClear.addEventListener("click", clearFile);

function setFile(f) {
  selectedFile = f;
  const reader = new FileReader();
  reader.onload = (e) => { previewImg.src = e.target.result; };
  reader.readAsDataURL(f);
  fileName.textContent = f.name;
  fileSize.textContent = formatBytes(f.size);
  dropZone.classList.add("hidden");
  filePreview.classList.remove("hidden");
}

function clearFile() {
  selectedFile = null;
  fileInput.value = "";
  previewImg.src = "";
  dropZone.classList.remove("hidden");
  filePreview.classList.add("hidden");
}

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1024 / 1024).toFixed(1) + " MB";
}

// ── Search triggers ───────────────────────────────────
btnUrlSearch.addEventListener("click", () => {
  const url = urlInput.value.trim();
  if (!url) return;
  searchByUrl(url);
});

urlInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") btnUrlSearch.click();
});

btnFileSearch.addEventListener("click", () => {
  if (!selectedFile) return;
  searchByFile(selectedFile);
});

// ── URL search ────────────────────────────────────────
async function searchByUrl(imageUrl) {
  showStatus("Querying Google Lens, Yandex, TinEye, Bing…");
  hideError();
  hideResults();

  try {
    const res = await fetch("/api/search/url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: imageUrl }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error ?? res.statusText);
    }

    const data = await res.json();
    renderResults(data, imageUrl);
  } catch (e) {
    showError(e.message);
  } finally {
    hideStatus();
  }
}

// ── File search ───────────────────────────────────────
async function searchByFile(file) {
  showStatus("Uploading & searching across engines…");
  hideError();
  hideResults();

  try {
    const formData = new FormData();
    formData.append("image", file);

    const res = await fetch("/api/search/file", {
      method: "POST",
      body: formData,
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error ?? res.statusText);
    }

    const data = await res.json();
    renderResults(data, null);
  } catch (e) {
    showError(e.message);
  } finally {
    hideStatus();
  }
}

// ── Render results ────────────────────────────────────
const PROVIDER_COLORS = {
  "Google Lens": "#4285F4",
  "Google Lens (SerpAPI)": "#4285F4",
  "Yandex Images": "#FF3333",
  "TinEye": "#0B4EA2",
  "Bing Visual Search": "#008373",
};

function renderResults(data, imageUrl) {
  // Meta
  resultCount.textContent = `${data.totalMatches} match${data.totalMatches !== 1 ? "es" : ""}`;
  resultTime.textContent = `${data.searchTime}ms`;

  if (data.phash) {
    phashVal.textContent = data.phash;
    phashBadge.classList.remove("hidden");
  } else {
    phashBadge.classList.add("hidden");
  }

  // Provider badges
  providerBadges.innerHTML = "";
  for (const pr of data.providers) {
    const badge = document.createElement("span");
    badge.className = "provider-badge" + (pr.matches.length > 0 ? " has-results" : "");
    badge.textContent = `${pr.provider} (${pr.matches.length})`;
    providerBadges.appendChild(badge);
  }

  // Match cards
  resultsGrid.innerHTML = "";
  if (data.aggregated.length === 0) {
    resultsGrid.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:var(--muted);padding:40px 0;">
      No visual matches found. Try opening the search engines directly below.
    </div>`;
  } else {
    for (const match of data.aggregated) {
      resultsGrid.appendChild(buildCard(match));
    }
  }

  // Provider links
  providerLinkRow.innerHTML = "";
  const providerUrls = buildProviderUrls(imageUrl, data.providers);
  for (const { name, url, color } of providerUrls) {
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.className = "provider-link";
    a.innerHTML = `<span class="provider-dot" style="background:${color}"></span>${name}`;
    providerLinkRow.appendChild(a);
  }

  resultsSection.classList.remove("hidden");
  resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

function buildCard(match) {
  const card = document.createElement("div");
  card.className = "match-card";

  const thumb = match.thumbnail || match.imageUrl;
  const confidence = Math.round(match.confidence * 100);

  card.innerHTML = `
    <a href="${esc(match.url)}" target="_blank" rel="noopener noreferrer">
      ${thumb
        ? `<img class="card-thumb" src="${esc(thumb)}" alt="" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'" />`
        : ""}
      <div class="card-thumb-placeholder" ${thumb ? 'style="display:none"' : ""}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
      </div>
    </a>
    <div class="card-body">
      <a href="${esc(match.url)}" target="_blank" rel="noopener noreferrer">
        <div class="card-title" title="${esc(match.title)}">${esc(match.title)}</div>
      </a>
      <div class="card-source">${esc(match.source)}</div>
      <div class="card-footer">
        <div class="card-providers">
          ${match.providers.map(p => `<span class="mini-badge" title="${esc(p)}">${abbrev(p)}</span>`).join("")}
        </div>
        <div class="confidence-bar">
          <div class="conf-fill"><div class="conf-fill-inner" style="width:${confidence}%"></div></div>
          <span>${confidence}%</span>
        </div>
      </div>
    </div>
  `;
  return card;
}

function buildProviderUrls(imageUrl, providers) {
  const links = [];

  // Always show provider links
  if (imageUrl) {
    links.push({
      name: "Google Lens",
      url: `https://lens.google.com/uploadbyurl?url=${encodeURIComponent(imageUrl)}`,
      color: "#4285F4",
    });
    links.push({
      name: "Yandex",
      url: `https://yandex.com/images/search?url=${encodeURIComponent(imageUrl)}&rpt=imageview`,
      color: "#FF3333",
    });
    links.push({
      name: "TinEye",
      url: `https://tineye.com/search/?url=${encodeURIComponent(imageUrl)}`,
      color: "#0B4EA2",
    });
    links.push({
      name: "Bing",
      url: `https://www.bing.com/images/searchbyimage?url=${encodeURIComponent(imageUrl)}`,
      color: "#008373",
    });
  }

  // Add direct links from provider results
  for (const pr of providers) {
    if (pr.searchUrl && pr.searchUrl.startsWith("http")) {
      const already = links.some((l) => l.name === pr.provider);
      if (!already) {
        links.push({
          name: pr.provider,
          url: pr.searchUrl,
          color: PROVIDER_COLORS[pr.provider] ?? "#888",
        });
      }
    }
  }

  return links;
}

// ── Helpers ───────────────────────────────────────────
function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function abbrev(name) {
  const map = {
    "Google Lens": "GL",
    "Google Lens (SerpAPI)": "GL+",
    "Yandex Images": "YX",
    "TinEye": "TE",
    "Bing Visual Search": "BG",
  };
  return map[name] ?? name.slice(0, 2).toUpperCase();
}

function showStatus(msg) {
  statusText.textContent = msg;
  statusBar.classList.remove("hidden");
}
function hideStatus() { statusBar.classList.add("hidden"); }
function showError(msg) { errorMsg.textContent = msg; errorBox.classList.remove("hidden"); }
function hideError() { errorBox.classList.add("hidden"); }
function hideResults() { resultsSection.classList.add("hidden"); }
