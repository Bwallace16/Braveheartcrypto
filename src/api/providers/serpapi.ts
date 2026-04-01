/**
 * SerpAPI provider — structured JSON results from Google, Bing, Yandex.
 * Requires SERPAPI_KEY env var. Provides the highest-quality structured results.
 * Free tier: 100 searches/month. https://serpapi.com
 */
import { type ProviderResult, domain } from "./base.ts";

const SERPAPI_BASE = "https://serpapi.com/search.json";
const API_KEY = process.env.SERPAPI_KEY;

interface SerpApiImageResult {
  link?: string;
  original?: string;
  thumbnail?: string;
  title?: string;
  source?: string;
}

export async function searchSerpApi(imageUrl: string): Promise<ProviderResult | null> {
  if (!API_KEY) return null;

  const url = new URL(SERPAPI_BASE);
  url.searchParams.set("engine", "google_lens");
  url.searchParams.set("url", imageUrl);
  url.searchParams.set("api_key", API_KEY);

  try {
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return null;

    const data = await res.json() as {
      visual_matches?: SerpApiImageResult[];
      image_results?: SerpApiImageResult[];
      search_metadata?: { google_lens_url?: string };
    };

    const raw: SerpApiImageResult[] = [
      ...(data.visual_matches ?? []),
      ...(data.image_results ?? []),
    ];

    const matches: ProviderResult["matches"] = raw.slice(0, 20).map((r) => ({
      title: r.title ?? "Visual match",
      url: r.link ?? r.original ?? "",
      imageUrl: r.original,
      thumbnail: r.thumbnail,
      source: r.source ?? (r.link ? domain(r.link) : "unknown"),
      similarity: 0.9, // SerpAPI / Google Lens has high confidence
    }));

    return {
      provider: "Google Lens (SerpAPI)",
      searchUrl: data.search_metadata?.google_lens_url ?? url.toString(),
      matches,
    };
  } catch {
    return null;
  }
}
