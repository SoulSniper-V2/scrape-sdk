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
import { firstHeading } from "../heading.js";
import { markdownToText } from "../markdown.js";

const BASE = "https://api.parallel.ai/v1";

export interface ParallelConfig extends Partial<AdapterHttp> {
  apiKey: string;
}

interface ParallelResult {
  url?: string;
  title?: string | null;
  publish_date?: string | null;
  excerpts?: string[] | null;
  full_content?: string | null;
}

/** Parallel: objective-led web search and full-page extract. */
export function parallel(config: ParallelConfig): ScrapeProvider {
  const fetchFn = config.fetch ?? globalThis.fetch.bind(globalThis);
  const auth = { "x-api-key": config.apiKey };

  return {
    name: "parallel",
    capabilities: ["scrape", "search"],
    cost: 24,

    async scrape(url: string, options?: ScrapeOptions): Promise<ScrapeResult> {
      if (options?.headers) throw new UnsupportedOptionError("headers", "parallel");
      if (options?.format === "html") throw new UnsupportedOptionError("format:html", "parallel");
      if (options?.format === "json" || options?.schema) throw new UnsupportedOptionError("schema", "parallel");
      if (options?.includeSelectors) throw new UnsupportedOptionError("includeSelectors", "parallel");
      if (options?.excludeSelectors) throw new UnsupportedOptionError("excludeSelectors", "parallel");
      const startTime = Date.now();
      const json = await requestJson<{
        results?: ParallelResult[];
        errors?: Array<{ url?: string; error_type?: string; content?: string | null; http_status_code?: number | null }>;
      }>(
        fetchFn,
        `${BASE}/extract`,
        {
          ...jsonInit(
            {
              urls: [url],
              ...(options?.purpose ? { objective: options.purpose } : {}),
              advanced_settings: { full_content: true },
            },
            auth
          ),
          signal: options?.signal,
        },
        "parallel"
      );
      const result = json.results?.[0];
      if (!result?.full_content) {
        const failed = json.errors?.[0];
        throw new ProviderResponseError(
          "parallel",
          failed?.content || failed?.error_type || "Parallel returned no page content"
        );
      }
      const markdown = result.full_content;
      return {
        url: result.url || url,
        title: result.title || firstHeading(markdown),
        markdown,
        text: options?.format === "text" ? markdownToText(markdown) : undefined,
        metadata: { statusCode: 200, publishedAt: result.publish_date ?? undefined },
        provider: "parallel",
        latencyMs: Date.now() - startTime,
      };
    },

    async search(query: string, options?: SearchOptions): Promise<SearchResult> {
      if (options?.beforeDate) throw new UnsupportedOptionError("beforeDate", "parallel");
      const startTime = Date.now();
      const after =
        options?.afterDate ??
        (options?.recencyMinutes
          ? new Date(Date.now() - options.recencyMinutes * 60_000).toISOString().slice(0, 10)
          : undefined);
      const sourcePolicy = {
        ...(options?.includeDomains?.length ? { include_domains: options.includeDomains } : {}),
        ...(options?.excludeDomains?.length ? { exclude_domains: options.excludeDomains } : {}),
        ...(after ? { after_date: after } : {}),
      };
      const json = await requestJson<{ results?: ParallelResult[] }>(
        fetchFn,
        `${BASE}/search`,
        {
          ...jsonInit(
            {
              objective: options?.purpose ?? query,
              search_queries: [query],
              advanced_settings: {
                max_results: options?.limit ?? 8,
                ...(options?.location ? { location: options.location.toLowerCase() } : {}),
                ...(Object.keys(sourcePolicy).length ? { source_policy: sourcePolicy } : {}),
              },
            },
            auth
          ),
          signal: options?.signal,
        },
        "parallel"
      );
      return {
        query,
        results: (json.results ?? []).map((row) => ({
          url: row.url ?? "",
          title: row.title ?? "",
          snippet: row.excerpts?.join("\n\n") ?? "",
          metadata: row.publish_date ? { publishedAt: row.publish_date } : undefined,
        })),
        provider: "parallel",
        latencyMs: Date.now() - startTime,
      };
    },
  };
}
