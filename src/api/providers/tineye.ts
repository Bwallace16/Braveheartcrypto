import { type ProviderResult, domain, safeFetch } from "./base.ts";

const TINEYE_BASE = "https://tineye.com";

function parseTinEyeHtml(html: string): ProviderResult["matches"] {
  const matches: ProviderResult["matches"] = [];
  const seen = new Set<string>();

  // TinEye result rows contain backlink URLs and image thumbnails
  for (const m of html.matchAll(/class="match-row"[\s\S]*?href="(https?:[^"]+)"[\s\S]*?src="(https?:[^"]+)"/g)) {
    const [, pageUrl, imgUrl] = m;
    if (!seen.has(pageUrl)) {
      seen.add(pageUrl);
      matches.push({
        title: "TinEye exact match",
        url: pageUrl,
        thumbnail: imgUrl,
        source: domain(pageUrl),
        similarity: 1.0, // TinEye finds exact/near-exact matches
      });
    }
    if (matches.length >= 15) break;
  }

  // Alternative: look for backlink URLs in the JSON API response
  if (matches.length === 0) {
    for (const m of html.matchAll(/"backlink_url"\s*:\s*"([^"]+)"/g)) {
      const u = m[1].replace(/\\/g, "");
      if (!seen.has(u)) {
        seen.add(u);
        matches.push({ title: "TinEye match", url: u, source: domain(u), similarity: 0.95 });
      }
      if (matches.length >= 15) break;
    }
  }

  return matches;
}

export async function searchTinEye(imageUrl: string): Promise<ProviderResult> {
  const searchUrl = `${TINEYE_BASE}/search?url=${encodeURIComponent(imageUrl)}&page=1&sort=score&order=desc`;

  const res = await safeFetch(searchUrl, {
    headers: { Referer: "https://tineye.com/" },
  });

  if (!res || !res.ok) {
    return { provider: "TinEye", searchUrl, matches: [] };
  }

  const html = await res.text();
  return { provider: "TinEye", searchUrl, matches: parseTinEyeHtml(html) };
}

export async function searchTinEyeFile(
  buffer: Buffer,
  _mimeType: string
): Promise<ProviderResult> {
  const searchUrl = `${TINEYE_BASE}/search`;

  const formData = new FormData();
  const blob = new Blob([buffer]);
  formData.append("image", blob, "image.jpg");

  const res = await safeFetch(searchUrl, {
    method: "POST",
    body: formData,
    headers: { Referer: "https://tineye.com/", Origin: "https://tineye.com" },
  });

  if (!res || !res.ok) return { provider: "TinEye", searchUrl, matches: [] };

  const html = await res.text();
  return { provider: "TinEye", searchUrl: res.url, matches: parseTinEyeHtml(html) };
}
