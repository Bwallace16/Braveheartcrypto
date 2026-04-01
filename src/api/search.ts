import { searchGoogle, searchGoogleFile } from "./providers/google.ts";
import { searchYandex, searchYandexFile } from "./providers/yandex.ts";
import { searchTinEye, searchTinEyeFile } from "./providers/tineye.ts";
import { searchBing, searchBingFile } from "./providers/bing.ts";
import { searchSerpApi } from "./providers/serpapi.ts";
import { computePhash, hashToHex, similarityScore } from "./phash.ts";
import type { ProviderResult, ProviderMatch } from "./providers/base.ts";

export interface AggregatedMatch {
  url: string;
  title: string;
  imageUrl?: string;
  thumbnail?: string;
  source: string;
  providers: string[];
  confidence: number; // 0-1
}

export interface SearchResponse {
  query: string;
  queryType: "url" | "file";
  phash?: string;
  providers: ProviderResult[];
  aggregated: AggregatedMatch[];
  totalMatches: number;
  searchTime: number;
}

/**
 * Aggregate matches across providers.
 * URLs found by multiple providers get boosted confidence.
 */
function aggregate(providerResults: ProviderResult[]): AggregatedMatch[] {
  // Group by source domain
  const byDomain = new Map<string, AggregatedMatch>();

  for (const pr of providerResults) {
    for (const match of pr.matches) {
      if (!match.url) continue;

      let key: string;
      try {
        const u = new URL(match.url);
        key = u.hostname + u.pathname.slice(0, 50);
      } catch {
        key = match.url.slice(0, 80);
      }

      if (byDomain.has(key)) {
        const existing = byDomain.get(key)!;
        if (!existing.providers.includes(pr.provider)) {
          existing.providers.push(pr.provider);
        }
        // More providers → higher confidence
        existing.confidence = Math.min(
          1,
          existing.confidence + 0.15
        );
        // Prefer matches with thumbnails/images
        if (!existing.thumbnail && match.thumbnail) existing.thumbnail = match.thumbnail;
        if (!existing.imageUrl && match.imageUrl) existing.imageUrl = match.imageUrl;
      } else {
        byDomain.set(key, {
          url: match.url,
          title: match.title,
          imageUrl: match.imageUrl,
          thumbnail: match.thumbnail ?? match.imageUrl,
          source: match.source,
          providers: [pr.provider],
          confidence: match.similarity ?? confidenceFromProvider(pr.provider),
        });
      }
    }
  }

  return Array.from(byDomain.values())
    .sort((a, b) => b.confidence - a.confidence || b.providers.length - a.providers.length)
    .slice(0, 30);
}

function confidenceFromProvider(provider: string): number {
  if (provider.includes("SerpAPI")) return 0.92;
  if (provider.includes("TinEye")) return 0.90;
  if (provider.includes("Google")) return 0.85;
  if (provider.includes("Yandex")) return 0.80;
  if (provider.includes("Bing")) return 0.75;
  return 0.70;
}

export async function searchByUrl(imageUrl: string): Promise<SearchResponse> {
  const start = Date.now();

  // Validate URL
  new URL(imageUrl); // throws if invalid

  // Compute pHash of the source image
  let phash: string | undefined;
  try {
    const imgRes = await fetch(imageUrl, {
      signal: AbortSignal.timeout(10_000),
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    if (imgRes.ok) {
      const buf = Buffer.from(await imgRes.arrayBuffer());
      phash = hashToHex(await computePhash(buf));
    }
  } catch { /* pHash is optional */ }

  // Run all providers concurrently
  const tasks = [
    searchGoogle(imageUrl),
    searchYandex(imageUrl),
    searchTinEye(imageUrl),
    searchBing(imageUrl),
    searchSerpApi(imageUrl),
  ];

  const settled = await Promise.allSettled(tasks);
  const providers: ProviderResult[] = settled
    .map((s) => (s.status === "fulfilled" ? s.value : null))
    .filter((v): v is NonNullable<typeof v> => v !== null);

  const aggregated = aggregate(providers);

  return {
    query: imageUrl,
    queryType: "url",
    phash,
    providers,
    aggregated,
    totalMatches: aggregated.length,
    searchTime: Date.now() - start,
  };
}

export async function searchByFile(
  buffer: Buffer,
  mimeType: string,
  filename: string
): Promise<SearchResponse> {
  const start = Date.now();

  // Compute pHash
  let phash: string | undefined;
  try {
    phash = hashToHex(await computePhash(buffer));
  } catch { /* optional */ }

  // Run providers concurrently
  const tasks = [
    searchGoogleFile(buffer, mimeType),
    searchYandexFile(buffer, mimeType),
    searchTinEyeFile(buffer, mimeType),
    searchBingFile(buffer, mimeType),
    // SerpAPI file upload not implemented (URL-based only)
  ];

  const settled = await Promise.allSettled(tasks);
  const providers: ProviderResult[] = settled
    .map((s) => (s.status === "fulfilled" ? s.value : null))
    .filter((v): v is NonNullable<typeof v> => v !== null);

  const aggregated = aggregate(providers);

  return {
    query: filename,
    queryType: "file",
    phash,
    providers,
    aggregated,
    totalMatches: aggregated.length,
    searchTime: Date.now() - start,
  };
}
