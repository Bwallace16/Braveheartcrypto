import { type ProviderResult, domain, safeFetch } from "./base.ts";

const BASE = "https://yandex.com/images/search";

function parseYandexHtml(html: string): ProviderResult["matches"] {
  const matches: ProviderResult["matches"] = [];
  const seen = new Set<string>();

  // Yandex embeds results in a JSON payload inside <script> tags
  for (const block of html.matchAll(/"url":"(https?:[^"]+)","thumb":\{"url":"(https?:[^"]+)"/g)) {
    const [, pageUrl, thumbUrl] = block;
    if (!seen.has(pageUrl)) {
      seen.add(pageUrl);
      matches.push({
        title: "Yandex visual match",
        url: pageUrl,
        thumbnail: thumbUrl.replace(/\\u002F/g, "/"),
        source: domain(pageUrl),
      });
    }
    if (matches.length >= 15) break;
  }

  // Second pass: extract og:image from snippets
  if (matches.length === 0) {
    for (const m of html.matchAll(/"img_href":"(https?:[^"]+)"/g)) {
      const u = m[1];
      if (!seen.has(u)) {
        seen.add(u);
        matches.push({ title: "Yandex match", url: u, imageUrl: u, source: domain(u) });
      }
      if (matches.length >= 15) break;
    }
  }

  return matches;
}

export async function searchYandex(imageUrl: string): Promise<ProviderResult> {
  const searchUrl = `${BASE}?url=${encodeURIComponent(imageUrl)}&rpt=imageview`;

  const res = await safeFetch(searchUrl, {
    headers: {
      Referer: "https://yandex.com/",
      "Accept-Language": "en-US,en;q=0.9",
    },
  });

  if (!res || !res.ok) {
    return { provider: "Yandex Images", searchUrl, matches: [] };
  }

  const html = await res.text();
  return { provider: "Yandex Images", searchUrl, matches: parseYandexHtml(html) };
}

export async function searchYandexFile(
  buffer: Buffer,
  mimeType: string
): Promise<ProviderResult> {
  // Yandex file upload endpoint
  const uploadUrl = "https://yandex.com/images/search?rpt=imageview&format=json&request=%7B%22blocks%22%3A%5B%7B%22block%22%3A%22b-page_type_search-by-image__link%22%7D%5D%7D";
  const searchUrl = "https://yandex.com/images/search?rpt=imageview";

  const formData = new FormData();
  const blob = new Blob([buffer], { type: mimeType });
  formData.append("upfile", blob, "image.jpg");
  formData.append("prg", "1");

  const res = await safeFetch(uploadUrl, { method: "POST", body: formData });
  if (!res || !res.ok) return { provider: "Yandex Images", searchUrl, matches: [] };

  try {
    const data = await res.json() as { blocks?: Array<{ html?: string }> };
    const html = data?.blocks?.[0]?.html ?? "";
    // Extract the redirect URL from Yandex's response
    const urlMatch = html.match(/href="([^"]+)"/);
    if (urlMatch) {
      const redirectUrl = urlMatch[1].replace(/&amp;/g, "&");
      const res2 = await safeFetch(`https://yandex.com${redirectUrl}`);
      if (res2) {
        const html2 = await res2.text();
        return { provider: "Yandex Images", searchUrl: res2.url, matches: parseYandexHtml(html2) };
      }
    }
  } catch { /* fallback */ }

  return { provider: "Yandex Images", searchUrl, matches: [] };
}
