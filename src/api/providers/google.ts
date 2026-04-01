import { type ProviderResult, domain, safeFetch } from "./base.ts";

const LENS_URL = "https://lens.google.com";

/** Parse Open Graph / image tags from HTML snippet */
function extractMatches(html: string, _imageUrl: string) {
  const matches: ProviderResult["matches"] = [];
  const seen = new Set<string>();

  // Google Lens embeds results as JSON in __Secure-... script blobs
  // We look for AF_initDataCallback payloads
  const jsonBlocks = html.matchAll(/AF_initDataCallback\((\{.*?\})\s*\);/gs);
  for (const block of jsonBlocks) {
    try {
      const raw = block[1].replace(/\\x([0-9A-Fa-f]{2})/g, (_, h) =>
        String.fromCharCode(parseInt(h, 16))
      );
      const data = JSON.parse(raw);
      // Walk the nested array looking for url-like strings
      JSON.stringify(data, (_, v) => {
        if (
          typeof v === "string" &&
          v.startsWith("http") &&
          !v.includes("google.com") &&
          !seen.has(v)
        ) {
          seen.add(v);
          if (v.match(/\.(jpg|jpeg|png|gif|webp)/i)) {
            matches.push({
              title: "Visual match",
              url: v,
              imageUrl: v,
              source: domain(v),
            });
          }
        }
        return v;
      });
    } catch {
      // ignore malformed blocks
    }
  }

  // Fallback: grab any image URLs not from Google domains
  if (matches.length === 0) {
    const imgRe = /https?:\/\/[^\s"'<>]+\.(jpg|jpeg|png|gif|webp)[^\s"'<>]*/gi;
    for (const m of html.matchAll(imgRe)) {
      const u = m[0];
      if (!u.includes("google") && !seen.has(u)) {
        seen.add(u);
        matches.push({ title: "Image match", url: u, imageUrl: u, source: domain(u) });
        if (matches.length >= 10) break;
      }
    }
  }

  return matches.slice(0, 15);
}

export async function searchGoogle(imageUrl: string): Promise<ProviderResult> {
  const searchUrl = `${LENS_URL}/uploadbyurl?url=${encodeURIComponent(imageUrl)}`;

  const res = await safeFetch(searchUrl);
  if (!res || !res.ok) {
    return { provider: "Google Lens", searchUrl, matches: [] };
  }

  const html = await res.text();
  const matches = extractMatches(html, imageUrl);

  return { provider: "Google Lens", searchUrl, matches };
}

export async function searchGoogleFile(
  buffer: Buffer,
  mimeType: string
): Promise<ProviderResult> {
  const searchUrl = `${LENS_URL}/v3/upload?hl=en&re=df&stcs=1`;

  const formData = new FormData();
  const blob = new Blob([buffer], { type: mimeType });
  formData.append("encoded_image", blob, "image.jpg");
  formData.append("image_content", "");

  const res = await safeFetch(searchUrl, { method: "POST", body: formData });
  const landingUrl = res?.url ?? `${LENS_URL}/uploadbyurl`;

  const html = res ? await res.text() : "";
  const matches = html ? extractMatches(html, "") : [];

  return { provider: "Google Lens", searchUrl: landingUrl, matches };
}
