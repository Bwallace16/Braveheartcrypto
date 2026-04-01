#!/usr/bin/env bun
import { searchUsername } from "./sherlock.ts";
import type { QueryResult } from "./types.ts";
import siteData from "./sites.json" with { type: "json" };

const RESET = "\x1b[0m";
const GREEN = "\x1b[32m";
const RED = "\x1b[31m";
const YELLOW = "\x1b[33m";
const CYAN = "\x1b[36m";
const BOLD = "\x1b[1m";
const DIM = "\x1b[2m";

function printUsage() {
  console.log(`
${BOLD}Sherlock Username Search${RESET}
Hunt down social media accounts by username across 40+ networks.

${BOLD}Usage:${RESET}
  bun src/cli.ts <username> [options]
  bun src/cli.ts <username1> <username2> ... [options]

${BOLD}Options:${RESET}
  --timeout <ms>        Request timeout in milliseconds (default: 30000)
  --concurrency <n>     Parallel requests (default: 20)
  --site <name>         Limit search to specific site(s) (repeatable)
  --include-nsfw        Include NSFW sites
  --output <file>       Save results to JSON file
  --csv                 Save results to CSV file
  --claimed-only        Only show claimed results
  --list-sites          List all available sites and exit
  --help, -h            Show this help message

${BOLD}Examples:${RESET}
  bun src/cli.ts johndoe
  bun src/cli.ts johndoe janedoe
  bun src/cli.ts johndoe --site GitHub --site Reddit
  bun src/cli.ts johndoe --claimed-only --output results.json
`);
}

function printBanner() {
  console.log(`
${CYAN}${BOLD}  ___ _               _         _
 / __| |_  ___ _ _ | |___  ___| |__
 \\__ \\ ' \\/ -_) '_|| / _ \\/ __| / /
 |___/_||_\\___|_|  |_\\___/\\___|_\\_\\ ${RESET}
${DIM}  Hunt down usernames across social networks${RESET}
`);
}

function colorStatus(status: QueryResult["status"]): string {
  switch (status) {
    case "claimed":
      return `${GREEN}[+]${RESET}`;
    case "available":
      return `${RED}[-]${RESET}`;
    case "illegal":
      return `${YELLOW}[!]${RESET}`;
    case "unknown":
    case "waf":
      return `${DIM}[?]${RESET}`;
  }
}

function formatResult(result: QueryResult): string {
  const indicator = colorStatus(result.status);
  const statusLabel = result.status.toUpperCase().padEnd(9);
  const site = result.site.padEnd(18);

  if (result.status === "claimed") {
    return `${indicator} ${BOLD}${site}${RESET}: ${result.url}`;
  } else if (result.status === "illegal") {
    return `${indicator} ${DIM}${site}: Invalid username format${RESET}`;
  } else {
    return `${indicator} ${DIM}${site}: ${result.url}${RESET}`;
  }
}

function resultsToJson(username: string, results: QueryResult[]): string {
  return JSON.stringify(
    {
      username,
      timestamp: new Date().toISOString(),
      total: results.length,
      claimed: results.filter((r) => r.status === "claimed").length,
      results: results.map((r) => ({
        site: r.site,
        url: r.url,
        urlMain: r.urlMain,
        status: r.status,
        httpStatus: r.httpStatus,
      })),
    },
    null,
    2
  );
}

function resultsToCsv(username: string, results: QueryResult[]): string {
  const header = "username,site,url,status,http_status";
  const rows = results.map(
    (r) =>
      `${username},${r.site},"${r.url}",${r.status},${r.httpStatus ?? ""}`
  );
  return [header, ...rows].join("\n");
}

function listSites() {
  const sites = Object.keys(siteData).sort();
  console.log(`\n${BOLD}Available sites (${sites.length}):${RESET}\n`);
  for (const site of sites) {
    const data = (siteData as Record<string, { urlMain: string }>)[site];
    console.log(`  ${site.padEnd(20)} ${DIM}${data.urlMain}${RESET}`);
  }
  console.log();
}

async function runSearch(username: string, args: ParsedArgs): Promise<void> {
  console.log(`\n${BOLD}Searching for username: ${CYAN}${username}${RESET}\n`);

  const results: QueryResult[] = [];
  let claimedCount = 0;

  await searchUsername(username, siteData as never, {
    timeout: args.timeout,
    concurrency: args.concurrency,
    sites: args.sites.length > 0 ? args.sites : undefined,
    onResult: (result) => {
      results.push(result);
      if (!args.claimedOnly || result.status === "claimed") {
        console.log(formatResult(result));
      }
      if (result.status === "claimed") claimedCount++;
    },
  });

  console.log(
    `\n${BOLD}Results for ${CYAN}${username}${RESET}: ` +
      `${GREEN}${claimedCount} claimed${RESET} / ${results.length} checked\n`
  );

  if (args.outputFile) {
    const json = resultsToJson(username, results);
    await Bun.write(args.outputFile, json);
    console.log(`${DIM}Results saved to ${args.outputFile}${RESET}`);
  }

  if (args.csvFile) {
    const csv = resultsToCsv(username, results);
    await Bun.write(args.csvFile, csv);
    console.log(`${DIM}CSV saved to ${args.csvFile}${RESET}`);
  }
}

interface ParsedArgs {
  usernames: string[];
  timeout: number;
  concurrency: number;
  sites: string[];
  includeNsfw: boolean;
  outputFile?: string;
  csvFile?: string;
  claimedOnly: boolean;
  listSites: boolean;
  help: boolean;
}

function parseArgs(argv: string[]): ParsedArgs {
  const args: ParsedArgs = {
    usernames: [],
    timeout: 30_000,
    concurrency: 20,
    sites: [],
    includeNsfw: false,
    claimedOnly: false,
    listSites: false,
    help: false,
  };

  let i = 0;
  while (i < argv.length) {
    const arg = argv[i];
    switch (arg) {
      case "--help":
      case "-h":
        args.help = true;
        break;
      case "--list-sites":
        args.listSites = true;
        break;
      case "--claimed-only":
        args.claimedOnly = true;
        break;
      case "--include-nsfw":
        args.includeNsfw = true;
        break;
      case "--timeout":
        args.timeout = parseInt(argv[++i], 10);
        break;
      case "--concurrency":
        args.concurrency = parseInt(argv[++i], 10);
        break;
      case "--site":
        args.sites.push(argv[++i]);
        break;
      case "--output":
        args.outputFile = argv[++i];
        break;
      case "--csv":
        args.csvFile = argv[++i];
        break;
      default:
        if (!arg.startsWith("--")) {
          args.usernames.push(arg);
        }
    }
    i++;
  }

  return args;
}

async function main() {
  printBanner();

  const argv = process.argv.slice(2);
  const args = parseArgs(argv);

  if (args.help || argv.length === 0) {
    printUsage();
    process.exit(0);
  }

  if (args.listSites) {
    listSites();
    process.exit(0);
  }

  if (args.usernames.length === 0) {
    console.error(`${RED}Error: Please provide at least one username.${RESET}`);
    printUsage();
    process.exit(1);
  }

  for (const username of args.usernames) {
    await runSearch(username, args);
  }
}

main().catch((err) => {
  console.error(`${RED}Fatal error: ${err.message}${RESET}`);
  process.exit(1);
});
