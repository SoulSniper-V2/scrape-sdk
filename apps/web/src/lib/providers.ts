/**
 * The ten providers in the order `fromEnv()` tries them.
 * Colours follow the resistor code printed on ribbon cable: brown is 1, black is 0.
 */
export type Capability = "scrape" | "search" | "crawl" | "map" | "extract" | "agent";

export interface ProviderInfo {
  id: string;
  label: string;
  wire: string;
  color: string;
  /** Text colour that stays readable on the wire. */
  on: "#fff" | "#14171a";
  env: string | null;
  key: "required" | "optional" | "none";
  does: Capability[];
  line: string;
}

export const PROVIDERS: ProviderInfo[] = [
  { id: "firecrawl", label: "Firecrawl", wire: "brown", color: "#7c4a2d", on: "#fff", env: "FIRECRAWL_API_KEY", key: "optional", does: ["scrape", "search", "crawl", "map", "extract"], line: "Does everything except run an agent" },
  { id: "tinyfish", label: "TinyFish", wire: "red", color: "#d3352c", on: "#fff", env: "TINYFISH_API_KEY", key: "required", does: ["scrape", "search", "agent"], line: "Browser rendering, plus an agent you opt into" },
  { id: "tavily", label: "Tavily", wire: "orange", color: "#ee7a1f", on: "#14171a", env: "TAVILY_API_KEY", key: "required", does: ["scrape", "search"], line: "Search with a written answer" },
  { id: "context", label: "context.dev", wire: "yellow", color: "#f2c327", on: "#14171a", env: "CONTEXT_DEV_API_KEY", key: "optional", does: ["scrape", "search", "crawl", "extract"], line: "Scrapes and searches before you have a key" },
  { id: "exa", label: "Exa", wire: "green", color: "#35a05c", on: "#14171a", env: "EXA_API_KEY", key: "required", does: ["scrape", "search", "extract"], line: "Semantic search, then the page text" },
  { id: "parallel", label: "Parallel", wire: "blue", color: "#2b62c4", on: "#fff", env: "PARALLEL_API_KEY", key: "required", does: ["scrape", "search"], line: "Search by objective, full page extract" },
  { id: "spider", label: "Spider", wire: "violet", color: "#7a4bb0", on: "#fff", env: "SPIDER_API_KEY", key: "required", does: ["scrape", "crawl"], line: "Fast crawls of big sites" },
  { id: "browserbase", label: "Browserbase", wire: "grey", color: "#9aa1a8", on: "#14171a", env: "BROWSERBASE_API_KEY", key: "required", does: ["scrape", "extract"], line: "The Fetch API, without a session" },
  { id: "jina", label: "Jina", wire: "white", color: "#f4f5f4", on: "#14171a", env: "JINA_API_KEY", key: "optional", does: ["scrape", "search"], line: "Reader, open to most networks" },
  { id: "local", label: "Local", wire: "black", color: "#25292d", on: "#fff", env: null, key: "none", does: ["scrape"], line: "Plain HTML, read in your own process" },
];
