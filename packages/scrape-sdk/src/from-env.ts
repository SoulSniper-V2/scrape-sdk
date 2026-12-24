import { ScrapeClient } from "./client.js";
import { ScrapeClientConfig, ScrapeProvider } from "./types.js";
import { firecrawl } from "./adapters/firecrawl.js";
import { jina } from "./adapters/jina.js";
import { tavily } from "./adapters/tavily.js";
import { spider } from "./adapters/spider.js";
import { browserbase } from "./adapters/browserbase.js";
import { local } from "./adapters/local.js";
import { tinyfish } from "./adapters/tinyfish.js";
import { context } from "./adapters/context.js";
import { exa } from "./adapters/exa.js";
import { parallel } from "./adapters/parallel.js";

export interface FromEnvOptions {
  fetch?: typeof fetch;
  timeoutMs?: number;
  retries?: number;
  strategy?: ScrapeClientConfig["strategy"];
  cache?: ScrapeClientConfig["cache"];
  onFailover?: ScrapeClientConfig["onFailover"];
  /** Include Firecrawl's no-key Keyless/free surface when no API key is set. */
  firecrawlKeyless?: boolean;
  /**
   * Use context.dev without a key (scrape and search, shared daily quota) after Jina.
   * On by default. Turn off here or with `CONTEXT_KEYLESS=0`.
   */
  contextKeyless?: boolean;
  /** Enable TinyFish's paid goal-based Agent surface for `agent()`/schema extraction. */
  tinyfishAgent?: boolean;
}

/**
 * Build a client from environment keys.
 * With no keys: Jina → context.dev keyless → the local reader. Keyed providers go in front.
 * Firecrawl Keyless is opt-in because it changes the no-key network/usage profile.
 */
export function fromEnv(options: FromEnvOptions = {}): ScrapeClient {
  const fetchFn = options.fetch;
  const providers: ScrapeProvider[] = [];

  const firecrawlKey = process.env.FIRECRAWL_API_KEY || process.env.FIRECRAWL_KEY;
  const tavilyKey = process.env.TAVILY_API_KEY;
  const spiderKey = process.env.SPIDER_API_KEY || process.env.SPIDER_KEY;
  const browserbaseKey = process.env.BROWSERBASE_API_KEY;
  const jinaKey = process.env.JINA_API_KEY || process.env.JINA_KEY;
  const firecrawlKeyless = options.firecrawlKeyless ?? process.env.FIRECRAWL_KEYLESS === "1";
  const contextKey = process.env.CONTEXT_DEV_API_KEY || process.env.CONTEXT_API_KEY;
  const contextKeyless = options.contextKeyless ?? process.env.CONTEXT_KEYLESS !== "0";
  const exaKey = process.env.EXA_API_KEY;
  const parallelKey = process.env.PARALLEL_API_KEY;
  const tinyfishKey = process.env.TINYFISH_API_KEY;
  const tinyfishAgent = options.tinyfishAgent ?? process.env.TINYFISH_AGENT === "1";

  if (firecrawlKey || firecrawlKeyless) {
    providers.push(firecrawl({ apiKey: firecrawlKey, fetch: fetchFn }));
  }
  if (tinyfishKey) {
    providers.push(tinyfish({ apiKey: tinyfishKey, fetch: fetchFn, enableAgent: tinyfishAgent }));
  }
  if (tavilyKey) providers.push(tavily({ apiKey: tavilyKey, fetch: fetchFn }));
  if (contextKey) providers.push(context({ apiKey: contextKey, fetch: fetchFn }));
  if (exaKey) providers.push(exa({ apiKey: exaKey, fetch: fetchFn }));
  if (parallelKey) providers.push(parallel({ apiKey: parallelKey, fetch: fetchFn }));
  if (spiderKey) providers.push(spider({ apiKey: spiderKey, fetch: fetchFn }));
  if (browserbaseKey) providers.push(browserbase({ apiKey: browserbaseKey, fetch: fetchFn }));
  providers.push(jina({ apiKey: jinaKey, fetch: fetchFn }));
  if (!contextKey && contextKeyless) providers.push(context({ fetch: fetchFn }));
  providers.push(local({ fetch: fetchFn }));

  return new ScrapeClient({
    providers,
    timeoutMs: options.timeoutMs,
    retries: options.retries,
    strategy: options.strategy ?? "priority",
    cache: options.cache ?? { ttlMs: 60_000 },
    fetch: fetchFn,
    onFailover: options.onFailover,
  });
}
