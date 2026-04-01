import type { SiteData, QueryResult, QueryStatus } from "./types.ts";

const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_CONCURRENCY = 20;

function buildUrl(template: string, username: string): string {
  return template.replace("{}", username);
}

function checkRegex(pattern: string, username: string): boolean {
  return new RegExp(pattern).test(username);
}

async function checkSite(
  siteName: string,
  site: SiteData,
  username: string,
  timeout: number
): Promise<QueryResult> {
  const userUrl = buildUrl(site.url, username);
  const probeUrl = site.urlProbe ? buildUrl(site.urlProbe, username) : userUrl;

  if (site.regexCheck && !checkRegex(site.regexCheck, username)) {
    return {
      site: siteName,
      url: userUrl,
      urlMain: site.urlMain,
      status: "illegal",
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);

    const response = await fetch(probeUrl, {
      method: "GET",
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
    });

    clearTimeout(timer);

    const httpStatus = response.status;
    let status: QueryStatus = "unknown";

    if (site.errorType === "status_code") {
      status = httpStatus < 300 ? "claimed" : "available";
    } else if (site.errorType === "message") {
      const text = await response.text();
      const errorMsgs = Array.isArray(site.errorMsg)
        ? site.errorMsg
        : [site.errorMsg ?? ""];
      const hasError = errorMsgs.some((msg) => text.includes(msg));
      status = hasError ? "available" : "claimed";
    } else if (site.errorType === "response_url") {
      const finalUrl = response.url;
      const errorUrl = site.errorUrl ?? "";
      status = finalUrl.includes(errorUrl) ? "available" : "claimed";
    }

    return {
      site: siteName,
      url: userUrl,
      urlMain: site.urlMain,
      status,
      httpStatus,
    };
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === "AbortError" || err.message.includes("abort"));
    return {
      site: siteName,
      url: userUrl,
      urlMain: site.urlMain,
      status: isTimeout ? "unknown" : "unknown",
      httpStatus: undefined,
    };
  }
}

async function* batchedRequests<T>(
  tasks: (() => Promise<T>)[],
  concurrency: number
): AsyncGenerator<T> {
  let index = 0;
  const inFlight = new Set<Promise<{ value: T; resolve: () => void }>>();

  function launchNext() {
    if (index >= tasks.length) return;
    const task = tasks[index++];
    const p: Promise<{ value: T; resolve: () => void }> = task().then(
      (value) => ({
        value,
        resolve: () => inFlight.delete(p),
      })
    );
    inFlight.add(p);
  }

  for (let i = 0; i < Math.min(concurrency, tasks.length); i++) {
    launchNext();
  }

  while (inFlight.size > 0) {
    const { value, resolve } = await Promise.race(inFlight);
    resolve();
    launchNext();
    yield value;
  }
}

export interface SherlockOptions {
  timeout?: number;
  concurrency?: number;
  sites?: string[];
  includeNsfw?: boolean;
  onResult?: (result: QueryResult) => void;
}

export async function searchUsername(
  username: string,
  siteData: Record<string, SiteData>,
  options: SherlockOptions = {}
): Promise<QueryResult[]> {
  const {
    timeout = DEFAULT_TIMEOUT_MS,
    concurrency = DEFAULT_CONCURRENCY,
    sites,
    includeNsfw = false,
    onResult,
  } = options;

  const filteredSites = Object.entries(siteData).filter(([name, site]) => {
    if (sites && sites.length > 0 && !sites.includes(name)) return false;
    if (!includeNsfw && site.isNSFW) return false;
    return true;
  });

  const tasks = filteredSites.map(
    ([name, site]) =>
      () =>
        checkSite(name, site, username, timeout)
  );

  const results: QueryResult[] = [];

  for await (const result of batchedRequests(tasks, concurrency)) {
    results.push(result);
    onResult?.(result);
  }

  return results;
}
