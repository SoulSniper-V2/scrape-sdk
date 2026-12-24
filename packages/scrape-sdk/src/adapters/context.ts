import {
  AdapterHttp,
  CrawlOptions,
  CrawlResult,
  ExtractOptions,
  ExtractResult,
  ProviderCapability,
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

const BASE = "https://api.context.dev/v1";
const NAME = "context";
/** Keyless search returns at most this many rows. */
const KEYLESS_SEARCH_LIMIT = 10;

export interface ContextConfig extends Partial<AdapterHttp> {
  /**
   * Optional. Without a key, context.dev serves markdown/HTML scrape and web search
   * from a shared daily quota. Crawl, JSON extraction, images, and `waitForMs` need a key.
   */
  apiKey?: string;
}

interface Output<T> {
  requested?: boolean;
  success?: boolean | null;
  data?: T | null;
  error_code?: string;
  message?: string;
}

interface PageMetadata {
  title?: string;
  description?: string;
  language?: string;
  canonicalUrl?: string;
  image?: string;
  url?: string;
  success?: boolean;
  statusCode?: number;
}

interface ScrapeResponse {
  url?: string;
  markdown?: Output<string>;
  html?: Output<string>;
  json?: Output<unknown>;
  images?: Output<Array<string | { src?: string; url?: string }>>;
  metadata?: PageMetadata;
  key_metadata?: { credits_consumed?: number };
}

/** context.dev: scrape and web search with or without a key; crawl and JSON extraction with one. */
export function context(config: ContextConfig = {}): ScrapeProvider {
  const fetchFn = config.fetch ?? globalThis.fetch.bind(globalThis);
  const keyed = Boolean(config.apiKey);
  const auth: Record<string, string> = config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {};
  const capabilities: ProviderCapability[] = keyed
    ? ["scrape", "search", "crawl", "extract", "js"]
    : ["scrape", "search"];

  const provider: ScrapeProvider = {
    name: NAME,
    capabilities,
    cost: keyed ? 15 : 5,

    async scrape(url: string, options?: ScrapeOptions): Promise<ScrapeResult> {
      if (!keyed) {
        if (options?.schema || options?.format === "json") throw new UnsupportedOptionError("schema without an API key", NAME);
        if (options?.headers) throw new UnsupportedOptionError("headers without an API key", NAME);
        if (options?.waitForMs) throw new UnsupportedOptionError("waitForMs without an API key", NAME);
        if (options?.includeImages) throw new UnsupportedOptionError("includeImages without an API key", NAME);
      }
      const startTime = Date.now();
      const wantsJson = Boolean(options?.schema);
      const wantsHtml = options?.format === "html";
      const response = await requestJson<ScrapeResponse>(
        fetchFn,
        `${BASE}/web/scrape`,
        {
          ...jsonInit(
            {
              url,
              formats: {
                markdown: !wantsHtml && !wantsJson,
                html: wantsHtml,
                ...(wantsJson ? { json: true } : {}),
                ...(options?.includeImages ? { images: true } : {}),
              },
              sharedParams: {
                mainContentOnly: options?.onlyMainContent ?? true,
                ...(options?.includeSelectors ? { includeSelectors: options.includeSelectors } : {}),
                ...(options?.excludeSelectors ? { excludeSelectors: options.excludeSelectors } : {}),
                ...(options?.headers ? { headers: options.headers } : {}),
                ...(options?.waitForMs ? { waitFor: options.waitForMs } : {}),
              },
              ...(wantsHtml || wantsJson
                ? {}
                : {
                    markdownParams: {
                      includeLinks: true,
                      includeImages: options?.includeImages ?? false,
                    },
                  }),
              ...(wantsJson
                ? {
                    jsonParams: {
                      schema: options?.schema,
                      ...(options?.prompt ? { instructions: options.prompt } : {}),
                    },
                  }
                : {}),
            },
            auth
          ),
          signal: options?.signal,
        },
        NAME
      );

      const markdown = wantsHtml || wantsJson ? "" : output(response.markdown, "markdown");
      const html = wantsHtml ? output(response.html, "html") : undefined;
      const json = wantsJson ? output(response.json, "json") : undefined;
      const meta = response.metadata ?? {};
      return {
        url: response.url || url,
        title: meta.title || firstHeading(markdown),
        markdown,
        html,
        json,
        text: options?.format === "text" ? markdownToText(markdown) : undefined,
        links: options?.includeLinks ? markdownLinks(markdown) : undefined,
        images: response.images?.data
          ?.map((image) => (typeof image === "string" ? image : image.src || image.url || ""))
          .filter(Boolean),
        metadata: {
          description: meta.description,
          language: meta.language,
          canonicalUrl: meta.canonicalUrl,
          ogImage: meta.image,
          statusCode: 200,
        },
        provider: NAME,
        latencyMs: Date.now() - startTime,
        costCredits: response.key_metadata?.credits_consumed,
      };
    },

    async search(query: string, options?: SearchOptions): Promise<SearchResult> {
      const startTime = Date.now();
      const limit = options?.limit ?? 8;
      const json = await requestJson<{
        results?: Array<{
          url?: string;
          title?: string;
          description?: string;
          published_at?: string | null;
          highlights?: string[];
        }>;
      }>(
        fetchFn,
        `${BASE}/search`,
        {
          ...jsonInit(
            {
              query,
              limit: keyed ? limit : Math.min(limit, KEYLESS_SEARCH_LIMIT),
              index: searchIndex(options),
            },
            auth
          ),
          signal: options?.signal,
        },
        NAME
      );
      return {
        query,
        results: (json.results ?? []).map((row) => ({
          url: row.url ?? "",
          title: row.title ?? "",
          snippet: row.description ?? "",
          content: row.highlights?.join("\n\n"),
          metadata: row.published_at ? { publishedAt: row.published_at } : undefined,
        })),
        provider: NAME,
        latencyMs: Date.now() - startTime,
      };
    },
  };

  if (!keyed) return provider;

  provider.extract = async (url: string, options: ExtractOptions): Promise<ExtractResult> => {
    const result = await provider.scrape(url, {
      format: "json",
      schema: options.schema,
      prompt: options.prompt,
      signal: options.signal,
    });
    return { url: result.url, data: result.json, provider: NAME, latencyMs: result.latencyMs };
  };

  provider.crawl = async (url: string, options?: CrawlOptions): Promise<CrawlResult> => {
    if (options?.format === "html") throw new UnsupportedOptionError("format:html", NAME);
    if (options?.schema) throw new UnsupportedOptionError("schema", NAME);
    const startTime = Date.now();
    const json = await requestJson<{
      results?: Array<{ markdown?: string; metadata?: PageMetadata }>;
    }>(
      fetchFn,
      `${BASE}/web/crawl`,
      {
        ...jsonInit(
          {
            url,
            maxPages: options?.limit ?? 10,
            maxDepth: options?.maxDepth ?? 2,
            followSubdomains: options?.allowSubdomains ?? false,
            useMainContentOnly: options?.onlyMainContent ?? true,
            ...(options?.matchPatterns?.length ? { urlRegex: anyOf(options.matchPatterns) } : {}),
            ...(options?.excludePatterns?.length ? { excludeUrlRegex: anyOf(options.excludePatterns) } : {}),
          },
          auth
        ),
        signal: options?.signal,
      },
      NAME
    );
    const latencyMs = Date.now() - startTime;
    const pages = (json.results ?? [])
      .filter((page) => page.metadata?.success !== false && typeof page.markdown === "string")
      .map(
        (page): ScrapeResult => ({
          url: page.metadata?.url || url,
          title: page.metadata?.title || firstHeading(page.markdown ?? ""),
          markdown: page.markdown ?? "",
          text: options?.format === "text" ? markdownToText(page.markdown ?? "") : undefined,
          metadata: { description: page.metadata?.description, statusCode: page.metadata?.statusCode },
          provider: NAME,
          latencyMs,
        })
      );
    if (pages.length === 0) throw new ProviderResponseError(NAME, "context.dev crawl returned no pages");
    return { baseUrl: url, pages, totalPages: pages.length, provider: NAME, latencyMs };
  };

  return provider;
}

function output<T>(value: Output<T> | undefined, format: string): T {
  if (!value || value.success === false || value.data === null || value.data === undefined || value.data === "") {
    throw new ProviderResponseError(NAME, value?.message || value?.error_code || `context.dev returned no ${format}`);
  }
  return value.data;
}

function searchIndex(options?: SearchOptions): Record<string, unknown> {
  const from =
    options?.afterDate ??
    (options?.recencyMinutes ? new Date(Date.now() - options.recencyMinutes * 60_000).toISOString() : undefined);
  const date =
    from || options?.beforeDate
      ? { date: { ...(from ? { from } : {}), ...(options?.beforeDate ? { to: options.beforeDate } : {}) } }
      : {};
  if (options?.domainType === "research_paper") {
    if (options.includeDomains?.length || options.excludeDomains?.length) {
      throw new UnsupportedOptionError("domain filters with domainType:research_paper", NAME);
    }
    return { id: "scholar", ...date };
  }
  const languages = options?.language ? { languages: [options.language] } : {};
  const includeDomains = options?.includeDomains?.length ? { includeDomains: options.includeDomains } : {};
  if (options?.domainType === "news") {
    if (options.excludeDomains?.length) throw new UnsupportedOptionError("excludeDomains with domainType:news", NAME);
    return {
      id: "news",
      ...includeDomains,
      ...languages,
      ...(options.location ? { countries: [options.location.toLowerCase()] } : {}),
      ...date,
    };
  }
  return {
    id: "web",
    ...includeDomains,
    ...(options?.excludeDomains?.length ? { excludeDomains: options.excludeDomains } : {}),
    ...languages,
    ...date,
  };
}

function anyOf(patterns: string[]): string {
  return patterns.map((pattern) => `(?:${pattern})`).join("|");
}

function markdownLinks(markdown: string): string[] {
  return [...new Set([...markdown.matchAll(/\]\((https?:\/\/[^\s)]+)/g)].map((match) => match[1]))];
}
