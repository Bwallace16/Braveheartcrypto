export interface ProviderMatch {
  title: string;
  url: string;          // page where image was found
  imageUrl?: string;    // direct image URL
  thumbnail?: string;
  source: string;       // domain
  similarity?: number;  // 0-1 if available
}

export interface ProviderResult {
  provider: string;
  searchUrl: string;
  matches: ProviderMatch[];
  error?: string;
}

/** Standard browser-like headers to reduce bot detection */
export const BROWSER_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
  "Accept-Encoding": "gzip, deflate, br",
  "Cache-Control": "no-cache",
  Pragma: "no-cache",
};

export async function safeFetch(
  url: string,
  init?: RequestInit
): Promise<Response | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: { ...BROWSER_HEADERS, ...(init?.headers as Record<string, string> ?? {}) },
    });
    clearTimeout(timer);
    return res;
  } catch {
    return null;
  }
}

/** Extract domain from a URL string */
export function domain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
