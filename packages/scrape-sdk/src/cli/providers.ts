import { ScrapeProvider } from "../types.js";
import { browserbase } from "../adapters/browserbase.js";
import { context } from "../adapters/context.js";
import { exa } from "../adapters/exa.js";
import { firecrawl } from "../adapters/firecrawl.js";
import { jina } from "../adapters/jina.js";
import { local } from "../adapters/local.js";
import { parallel } from "../adapters/parallel.js";
import { spider } from "../adapters/spider.js";
import { tavily } from "../adapters/tavily.js";
import { tinyfish } from "../adapters/tinyfish.js";

interface Entry {
  /** Environment variables that hold the key, preferred name first. */
  env: string[];
  /** False when the provider also works with no key. */
  keyRequired: boolean;
  create(key: string | undefined): ScrapeProvider;
}

export const PROVIDERS: Record<string, Entry> = {
  firecrawl: {
    env: ["FIRECRAWL_API_KEY", "FIRECRAWL_KEY"],
    keyRequired: false,
    create: (key) => firecrawl(key ? { apiKey: key } : {}),
  },
  tinyfish: {
    env: ["TINYFISH_API_KEY"],
    keyRequired: true,
    create: (key) => tinyfish({ apiKey: key ?? "", enableAgent: process.env.TINYFISH_AGENT === "1" }),
  },
  tavily: { env: ["TAVILY_API_KEY"], keyRequired: true, create: (key) => tavily({ apiKey: key ?? "" }) },
  context: {
    env: ["CONTEXT_DEV_API_KEY", "CONTEXT_API_KEY"],
    keyRequired: false,
    create: (key) => context({ apiKey: key }),
  },
  exa: { env: ["EXA_API_KEY"], keyRequired: true, create: (key) => exa({ apiKey: key ?? "" }) },
  parallel: { env: ["PARALLEL_API_KEY"], keyRequired: true, create: (key) => parallel({ apiKey: key ?? "" }) },
  spider: { env: ["SPIDER_API_KEY", "SPIDER_KEY"], keyRequired: true, create: (key) => spider({ apiKey: key ?? "" }) },
  browserbase: {
    env: ["BROWSERBASE_API_KEY"],
    keyRequired: true,
    create: (key) => browserbase({ apiKey: key ?? "" }),
  },
  jina: { env: ["JINA_API_KEY", "JINA_KEY"], keyRequired: false, create: (key) => jina({ apiKey: key }) },
  local: { env: [], keyRequired: false, create: () => local() },
};

export function envKey(entry: Entry): string | undefined {
  return entry.env.map((name) => process.env[name]).find(Boolean);
}

export function createNamed(name: string): ScrapeProvider {
  const entry = PROVIDERS[name];
  if (!entry) throw new Error(`Unknown provider: ${name}. Use one of: ${Object.keys(PROVIDERS).join(", ")}`);
  const key = envKey(entry);
  if (entry.keyRequired && !key) throw new Error(`${entry.env[0]} is required for --provider ${name}`);
  return entry.create(key);
}

/** One row per provider for `scrape-sdk providers`. Never includes key values. */
export function providerTable(active: string[]) {
  return Object.entries(PROVIDERS).map(([name, entry]) => {
    const key = envKey(entry);
    const position = active.indexOf(name);
    return {
      provider: name,
      order: position === -1 ? null : position + 1,
      key: entry.env.length === 0 ? "none needed" : key ? "set" : entry.keyRequired ? "missing" : "optional, not set",
      env: entry.env[0] ?? null,
      capabilities: [...entry.create(key ?? (entry.keyRequired ? "unset" : undefined)).capabilities],
    };
  });
}
