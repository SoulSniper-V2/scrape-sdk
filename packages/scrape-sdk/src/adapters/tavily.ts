import {
  AdapterHttp,
  ScrapeOptions,
  ScrapeProvider,
  ScrapeResult,
  SearchOptions,
  SearchResult,
} from "../types.js";
import { jsonInit, requestJson } from "../http.js";
import { ProviderResponseError, UnsupportedOptionError } from "../errors.js";

export interface TavilyConfig extends Partial<AdapterHttp> {
  apiKey: string;
}

export function tavily(config: TavilyConfig): ScrapeProvider {
  const fetchFn = config.fetch ?? globalThis.fetch.bind(globalThis);
  const auth = { Authorization: `Bearer ${config.apiKey}` };

  return {
    name: "tavily",
    capabilities: ["scrape", "search"],
    cost: 20,
    async scrape(url: string, options?: ScrapeOptions): Promise<ScrapeResult> {
      if (options?.includeSelectors?.length) throw new UnsupportedOptionError("includeSelectors", "tavily");
      if (options?.excludeSelectors?.length) throw new UnsupportedOptionError("excludeSelectors", "tavily");
      if (options?.headers) throw new UnsupportedOptionError("headers", "tavily");
      if (options?.format === "html") throw new UnsupportedOptionError("format:html", "tavily");
      if (options?.format === "json" && !options.schema) {
        throw new UnsupportedOptionError("format:json", "tavily");
      }
      const startTime = Date.now();
      const json = await requestJson<{
        success?: boolean;
        error?: string;
        results?: Array<{ url?: string; raw_content?: string; title?: string; images?: string[] }>;
        failed_results?: Array<{ url?: string; error?: string }>;
        usage?: { credits?: number };
      }>(
        fetchFn,
        "https://api.tavily.com/extract",
        {
          ...jsonInit(
            {
              urls: [url],
              extract_depth: options?.onlyMainContent === false ? "advanced" : "basic",
              include_images: options?.includeImages ?? false,
              format: options?.format === "text" ? "text" : "markdown",
            },
            auth
          ),
          signal: options?.signal,
        },
        "tavily"
      );

      const failed = json.failed_results?.[0];
      if (json.success === false || failed || !json.results || json.results.length === 0) {
        throw new ProviderResponseError(
          "tavily",
          failed?.error || json.error || "Tavily returned no extract result"
        );
      }

      const item = json.results?.[0] || {};
      if (typeof item.raw_content !== "string") {
        throw new ProviderResponseError("tavily", "Tavily returned an empty extract result");
      }
      const content = item.raw_content || "";
      return {
        url: item.url || url,
        title: firstHeading(content) || item.title || "",
        markdown: content,
        text: options?.format === "text" ? content : undefined,
        images: item.images,
        metadata: { statusCode: 200 },
        provider: "tavily",
        latencyMs: Date.now() - startTime,
        costCredits: json.usage?.credits,
      };
    },

    async search(query: string, options?: SearchOptions): Promise<SearchResult> {
      const startTime = Date.now();
      const json = await requestJson<{
        answer?: string;
        results?: Array<{ url?: string; title?: string; content?: string; score?: number; raw_content?: string }>;
      }>(
        fetchFn,
        "https://api.tavily.com/search",
        {
          ...jsonInit(
            {
              query,
              max_results: options?.limit ?? 8,
              include_answer: options?.includeAnswer ?? false,
              include_raw_content: options?.includeRawContent ?? false,
              ...(options?.includeDomains?.length ? { include_domains: options.includeDomains } : {}),
              ...(options?.excludeDomains?.length ? { exclude_domains: options.excludeDomains } : {}),
              ...(options?.afterDate ? { start_date: options.afterDate } : {}),
              ...(options?.beforeDate ? { end_date: options.beforeDate } : {}),
              ...(options?.domainType === "news" ? { topic: "news" } : {}),
            },
            auth
          ),
          signal: options?.signal,
        },
        "tavily"
      );

      return {
        query,
        answer: json.answer,
        results: (json.results || []).map((row) => ({
          url: row.url || "",
          title: row.title || "",
          snippet: row.content || "",
          content: row.raw_content,
          score: row.score,
        })),
        provider: "tavily",
        latencyMs: Date.now() - startTime,
      };
    },
  };
}

function firstHeading(markdown: string): string {
  const match = markdown.match(/^#\s+(.+)$/m);
  return match ? match[1].trim() : "";
}
