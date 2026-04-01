import { type ProviderResult, domain, safeFetch } from "./base.ts";

const BING_BASE = "https://www.bing.com";

function parseBingHtml(html: string): ProviderResult["matches"] {
  const matches: ProviderResult["matches"] = [];
  const seen = new Set<string>();

  // Bing Visual Search returns pages with igsrc (image source) attributes
  for (const m of html.matchAll(/purl":"([^"]+)","[^"]*?"turl":"([^"]+)"/g)) {
    const pageUrl = m[1].replace(/\\u0026/g, "&");
    const thumbUrl = m[2];
    if (!seen.has(pageUrl)) {
      seen.add(pageUrl);
      matches.push({ title: "Bing visual match", url: pageUrl, thumbnail: thumbUrl, source: domain(pageUrl) });
    }
    if (matches.length >= 15) break;
  }

  // Fallback: href in image result elements
  if (matches.length === 0) {
    for (const m of html.matchAll(/class="[^"]*iusc[^"]*"[^>]*m="{[^}]*&quot;purl&quot;:&quot;([^&]+)/g)) {
      const u = decodeURIComponent(m[1]);
      if (!seen.has(u)) {
        seen.add(u);
        matches.push({ title: "Bing match", url: u, source: domain(u) });
      }
      if (matches.length >= 15) break;
    }
  }

  return matches;
}

export async function searchBing(imageUrl: string): Promise<ProviderResult> {
  const searchUrl = `${BING_BASE}/images/searchbyimage?url=${encodeURIComponent(imageUrl)}`;

  const res = await safeFetch(searchUrl, {
    headers: { Referer: "https://www.bing.com/", "Accept-Encoding": "identity" },
  });

  if (!res || !res.ok) {
    return { provider: "Bing Visual Search", searchUrl, matches: [] };
  }

  const html = await res.text();
  return { provider: "Bing Visual Search", searchUrl, matches: parseBingHtml(html) };
}

export async function searchBingFile(
  buffer: Buffer,
  mimeType: string
): Promise<ProviderResult> {
  const searchUrl = `${BING_BASE}/images/searchbyimage`;

  const formData = new FormData();
  const blob = new Blob([buffer], { type: mimeType });
  formData.append("image", blob, "image.jpg");

  const res = await safeFetch(searchUrl, {
    method: "POST",
    body: formData,
    headers: { Referer: "https://www.bing.com/" },
  });

  if (!res || !res.ok) return { provider: "Bing Visual Search", searchUrl, matches: [] };

  const html = await res.text();
  return { provider: "Bing Visual Search", searchUrl: res.url, matches: parseBingHtml(html) };
}
