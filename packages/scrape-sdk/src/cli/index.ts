#!/usr/bin/env node
import { createRequire } from "node:module";
import { fromEnv } from "../from-env.js";
import { ScrapeClient } from "../client.js";
import { jina } from "../adapters/jina.js";
import { context } from "../adapters/context.js";
import { local } from "../adapters/local.js";
import { viaLine } from "../via.js";
import { agentInstructions } from "./instructions.js";
import { PROVIDERS, createNamed, providerTable } from "./providers.js";

const { version } = createRequire(import.meta.url)("../../package.json") as { version: string };
const COMMANDS = ["scrape", "search", "crawl", "map", "agent"];

function help(): void {
  console.log(`
scrape-sdk ${version}: read a web page as markdown (the real page, not a summary)

Usage:
  npx scrape-sdk <url>
  npx scrape-sdk scrape <url> [--format markdown|html|text] [--json] [--provider <name>]
  npx scrape-sdk search <query> [--limit 8] [--json]
  npx scrape-sdk map <url> [--limit 100] [--json]
  npx scrape-sdk crawl <url> [--limit 10] [--json]
  npx scrape-sdk agent <url> <goal...> [--provider tinyfish] [--json]
  npx scrape-sdk providers [--json]     what is configured, and what a key would add
  npx scrape-sdk instructions           how to use this, written for a coding agent

Providers: ${Object.keys(PROVIDERS).join(", ")}

Scrape and search work with no keys. Keyed providers are tried first:
${Object.values(PROVIDERS).flatMap((p) => p.env.slice(0, 1)).map((name) => `  ${name}`).join("\n")}

MCP server: npx -y scrape-sdk-mcp
`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    help();
    process.exit(0);
  }

  if (args[0] === "--version" || args[0] === "-v") {
    console.log(version);
    return;
  }

  if (args[0] === "instructions") {
    const client = fromEnv({ cache: false });
    print(agentInstructions({ version, providers: client.listProviders(), searchable: client.supports("search") }));
    return;
  }

  if (args[0] === "providers") {
    const rows = providerTable(fromEnv({ cache: false }).listProviders());
    if (args.includes("--json")) print(rows);
    else {
      for (const row of rows) {
        const order = row.order === null ? " -" : String(row.order).padStart(2);
        console.log(`${order}  ${row.provider.padEnd(12)} ${(row.env ?? "").padEnd(22)} ${row.key.padEnd(18)} ${row.capabilities.join(", ")}`);
      }
    }
    return;
  }

  if (args[0] === "mcp") {
    console.error("Start the MCP server with: npx scrape-sdk-mcp");
    process.exit(1);
  }

  const command = COMMANDS.includes(args[0]) ? args[0] : "scrape";
  const rest = command === args[0] ? args.slice(1) : args;
  const jsonOut = rest.includes("--json");
  const client = buildClient(rest);

  try {
    if (command === "search") {
      const query = searchQuery(rest);
      if (!query) throw new Error("Provide a search query");
      const result = await client.search(query, { limit: numberFlag(rest, "--limit", 8) });
      if (!jsonOut) console.error(viaLine(result));
      print(jsonOut ? result : result.results.map((r) => `- ${r.title}\n  ${r.url}\n  ${r.snippet}`).join("\n\n") || "No results");
      return;
    }

    if (command === "agent") {
      const url = rest.find((a) => a.startsWith("http://") || a.startsWith("https://"));
      const goal = agentGoal(rest);
      if (!url) throw new Error("Provide a valid http(s) URL");
      if (!goal) throw new Error("Provide an agent goal after the URL");
      const result = await client.agent(url, { goal });
      if (!jsonOut) console.error(viaLine(result));
      print(jsonOut ? result : JSON.stringify(result.data ?? {}, null, 2));
      return;
    }

    const url = rest.find((a) => a.startsWith("http://") || a.startsWith("https://"));
    if (!url) throw new Error("Provide a valid http(s) URL");

    if (command === "map") {
      const limit = numberFlag(rest, "--limit", 100);
      const result = await client.map(url, { limit });
      if (!jsonOut) console.error(viaLine(result));
      print(jsonOut ? result : result.links.join("\n") || "No links");
      return;
    }

    if (command === "crawl") {
      const limit = numberFlag(rest, "--limit", 10);
      const result = await client.crawl(url, { limit });
      if (!jsonOut) console.error(viaLine(result));
      print(jsonOut ? result : result.pages.map((p) => `# ${p.title}\n${p.url}\n\n${p.markdown}`).join("\n\n---\n\n"));
      return;
    }

    const formatIdx = rest.indexOf("--format");
    const format = formatIdx !== -1 ? rest[formatIdx + 1] : "markdown";
    if (format !== "markdown" && format !== "html" && format !== "text") {
      throw new Error("--format must be markdown, html, or text");
    }
    const result = await client.scrape(url, { format, onlyMainContent: true });
    if (!jsonOut) console.error(viaLine(result));
    print(jsonOut ? result : selectedContent(result, format));
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`scrape-sdk: ${message}`);
    process.exit(1);
  }
}

function buildClient(args: string[]): ScrapeClient {
  const providerIdx = args.indexOf("--provider");
  const named = providerIdx !== -1 ? args[providerIdx + 1] : undefined;
  if (!named) return fromEnv({ cache: false });

  const provider = createNamed(named);
  const fallback = [jina({ apiKey: process.env.JINA_API_KEY }), context(), local()].filter(
    (candidate) => candidate.name !== named
  );
  return new ScrapeClient({ provider, fallback: named === "local" ? [] : fallback });
}

function numberFlag(args: string[], flag: string, fallback: number): number {
  const index = args.indexOf(flag);
  if (index === -1) return fallback;
  const value = Number(args[index + 1]);
  if (!Number.isInteger(value) || value < 1) throw new Error(`${flag} must be a whole number of 1 or more`);
  return value;
}

function searchQuery(args: string[]): string {
  const values: string[] = [];
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === "--json") continue;
    if (arg === "--provider" || arg === "--format" || arg === "--limit") {
      index += 1;
      continue;
    }
    if (!arg.startsWith("--")) values.push(arg);
  }
  return values.join(" ").trim();
}

function agentGoal(args: string[]): string {
  const values: string[] = [];
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === "--json" || arg.startsWith("http://") || arg.startsWith("https://")) continue;
    if (arg === "--provider" || arg === "--format" || arg === "--limit") {
      index += 1;
      continue;
    }
    if (!arg.startsWith("--")) values.push(arg);
  }
  return values.join(" ").trim();
}

function selectedContent(
  result: { markdown: string; text?: string; html?: string },
  format: "markdown" | "html" | "text"
): string {
  const content = format === "html" ? result.html : format === "text" ? result.text : result.markdown;
  if (content === undefined) {
    throw new Error(`Provider did not return ${format} content`);
  }
  return content;
}

function print(value: unknown): void {
  if (typeof value === "string") console.log(value);
  else console.log(JSON.stringify(value, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
