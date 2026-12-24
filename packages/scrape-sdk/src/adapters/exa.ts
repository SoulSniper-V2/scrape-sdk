import {
  AdapterHttp,
  ExtractOptions,
  ExtractResult,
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

const BASE = "https://api.exa.ai";

export interface ExaConfig extends Partial<AdapterHttp> {
  apiKey: string;
  /** Exa search mode. Defaults to `auto`. */
  searchType?: "auto" | "lite" | "deep-lite" | "deep";
}

interface ExaResult {
  id?: string;
  url?: string;
  title?: string | null;
  text?: string;
  summary?: string;
  highlights?: string[];
  image?: string;
  author?: string | null;
  publishedDate?: string | null;
  score?: number;
  extras?: { links?: string[]; imageLinks?: string[] };
}

interface ContentsResponse {
  results?: ExaResult[];
  statuses?: Array<{ id?: string; status?: string; error?: { tag?: string; httpStatusCode?: number | null } | null }>;
}

/** Exa: semantic search plus page text from `/contents`. */
export function exa(config: ExaConfig): ScrapeProvider {
  const fetchFn = config.fetch ?? globalThis.fetch.bind(globalThis);
  const auth = { "x-api-key": config.apiKey };

  async function contents(url: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<ExaResult> {
    const json = await requestJson<ContentsResponse>(
      fetchFn,
      `${BASE}/contents`,
      { ...jsonInit({ urls: [url], ...body }, auth), signal },
      "exa"
    );
    const failed = json.statuses?.find((entry) => entry.status === "error");
    const result = json.results?.[0];
    if (failed || !result) {
      throw new ProviderResponseError("exa", failed?.error?.tag || "Exa returned no contents for this URL");
    }
    return result;
  }

  return {
    name: "exa",
    capabilities: ["scrape", "search", "extract"],
    cost: 22,

    async scrape(url: string, options?: ScrapeOptions): Promise<ScrapeResult> {
      if (options?.headers) throw new UnsupportedOptionError("headers", "exa");
      if (options?.format === "html") throw new UnsupportedOptionError("format:html", "exa");
      if (options?.includeSelectors) throw new UnsupportedOptionError("includeSelectors", "exa");
      if (options?.excludeSelectors) throw new UnsupportedOptionError("excludeSelectors", "exa");
      const startTime = Date.now();
      const extras = {
        ...(options?.includeLinks ? { links: 100 } : {}),
        ...(options?.includeImages ? { imageLinks: 50 } : {}),
      };
      const result = await contents(
        url,
        {
          text: true,
          ...(options?.schema ? { summary: { query: options.prompt, schema: options.schema } } : {}),
          ...(Object.keys(extras).length ? { extras } : {}),
        },
        options?.signal
      );
      const markdown = result.text ?? "";
      if (!markdown) throw new ProviderResponseError("exa", "Exa returned empty page text");
      return {
        url: result.url || url,
        title: result.title || firstHeading(markdown),
        markdown,
        text: options?.format === "text" ? markdownToText(markdown) : undefined,
        json: options?.schema ? parseSummary(result.summary) : undefined,
        links: result.extras?.links,
        images: result.extras?.imageLinks,
        metadata: {
          statusCode: 200,
          ogImage: result.image,
          author: result.author ?? undefined,
          publishedAt: result.publishedDate ?? undefined,
        },
        provider: "exa",
        latencyMs: Date.now() - startTime,
      };
    },

    async extract(url: string, options: ExtractOptions): Promise<ExtractResult> {
      const startTime = Date.now();
      const result = await contents(
        url,
        { summary: { query: options.prompt, schema: options.schema } },
        options.signal
      );
      return {
        url: result.url || url,
        data: parseSummary(result.summary),
        provider: "exa",
        latencyMs: Date.now() - startTime,
      };
    },

    async search(query: string, options?: SearchOptions): Promise<SearchResult> {
      const startTime = Date.now();
      const from =
        options?.afterDate ??
        (options?.recencyMinutes ? new Date(Date.now() - options.recencyMinutes * 60_000).toISOString() : undefined);
      const json = await requestJson<{ results?: ExaResult[] }>(
        fetchFn,
        `${BASE}/search`,
        {
          ...jsonInit(
            {
              query,
              type: config.searchType ?? "auto",
              numResults: options?.limit ?? 8,
              ...(options?.purpose ? { objective: options.purpose } : {}),
              ...(options?.location ? { userLocation: options.location.toUpperCase() } : {}),
              ...(options?.includeDomains?.length ? { includeDomains: options.includeDomains } : {}),
              ...(options?.excludeDomains?.length ? { excludeDomains: options.excludeDomains } : {}),
              ...(from ? { startPublishedDate: from } : {}),
              ...(options?.beforeDate ? { endPublishedDate: options.beforeDate } : {}),
              contents: { highlights: true, ...(options?.includeRawContent ? { text: true } : {}) },
            },
            auth
          ),
          signal: options?.signal,
        },
        "exa"
      );
      return {
        query,
        results: (json.results ?? []).map((row) => ({
          url: row.url ?? "",
          title: row.title ?? "",
          snippet: row.highlights?.join(" … ") ?? "",
          content: row.text,
          score: row.score,
          metadata: row.publishedDate ? { publishedAt: row.publishedDate } : undefined,
        })),
        provider: "exa",
        latencyMs: Date.now() - startTime,
      };
    },
  };
}

function parseSummary(summary: string | undefined): unknown {
  if (!summary) throw new ProviderResponseError("exa", "Exa returned no structured summary");
  try {
    return JSON.parse(summary);
  } catch {
    throw new ProviderResponseError("exa", "Exa returned a summary that is not JSON");
  }
}
