import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { context } from "./adapters/context.js";
import { exa } from "./adapters/exa.js";
import { parallel } from "./adapters/parallel.js";
import { ScrapeClient } from "./client.js";
import { ProviderResponseError, RateLimitError, UnsupportedOptionError } from "./errors.js";
import type { ScrapeProvider } from "./types.js";

interface Call {
  url: string;
  headers: Record<string, string>;
  body: any;
}

function record(data: unknown, status = 200): { calls: Call[]; fetch: typeof fetch } {
  const calls: Call[] = [];
  const fake = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({
      url: String(input),
      headers: init?.headers as Record<string, string>,
      body: JSON.parse(String(init?.body)),
    });
    return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return { calls, fetch: fake };
}

const page = {
  url: "https://example.com/",
  markdown: { requested: true, success: true, data: "This domain is for use in documentation." },
  metadata: { title: "Example Domain", language: "en" },
  key_metadata: { credits_consumed: 0 },
};

describe("context.dev adapter", () => {
  it("scrapes and searches without a key and sends no Authorization header", async () => {
    const { calls, fetch } = record(page);
    const provider = context({ fetch });
    assert.deepEqual([...provider.capabilities], ["scrape", "search"]);
    assert.equal(provider.crawl, undefined);
    const result = await provider.scrape("https://example.com");
    assert.equal(calls[0].url, "https://api.context.dev/v1/web/scrape");
    assert.equal(calls[0].headers.Authorization, undefined);
    assert.equal(calls[0].body.formats.markdown, true);
    assert.equal(calls[0].body.sharedParams.mainContentOnly, true);
    assert.equal(result.title, "Example Domain");
    assert.equal(result.costCredits, 0);
  });

  it("refuses keyed options without a key instead of dropping them", async () => {
    const provider = context({ fetch: record(page).fetch });
    await assert.rejects(provider.scrape("https://example.com", { waitForMs: 500 }), UnsupportedOptionError);
    await assert.rejects(provider.scrape("https://example.com", { headers: { a: "b" } }), UnsupportedOptionError);
  });

  it("adds crawl, extract and js with a key", async () => {
    const { calls, fetch } = record({
      results: [
        { markdown: "# A", metadata: { url: "https://example.com/a", title: "A", success: true } },
        { markdown: "", metadata: { url: "https://example.com/b", success: false } },
      ],
    });
    const provider = context({ apiKey: "k", fetch });
    assert.ok(provider.capabilities.includes("js"));
    const result = await provider.crawl!("https://example.com", { limit: 2, matchPatterns: ["/docs/", "/blog/"] });
    assert.equal(calls[0].headers.Authorization, "Bearer k");
    assert.equal(calls[0].body.maxPages, 2);
    assert.equal(calls[0].body.urlRegex, "(?:/docs/)|(?:/blog/)");
    assert.equal(result.totalPages, 1);
  });

  it("maps search filters onto the right index", async () => {
    const { calls, fetch } = record({ results: [{ url: "https://a.com", title: "A", description: "s" }] });
    const provider = context({ fetch });
    const result = await provider.search!("q", { limit: 50, excludeDomains: ["b.com"], afterDate: "2026-01-01" });
    assert.equal(calls[0].body.limit, 10);
    assert.deepEqual(calls[0].body.index, { id: "web", excludeDomains: ["b.com"], date: { from: "2026-01-01" } });
    assert.equal(result.results[0].snippet, "s");
    await provider.search!("q", { domainType: "research_paper" });
    assert.deepEqual(calls[1].body.index, { id: "scholar" });
  });

  it("treats an empty or failed output as a failure so the client moves on", async () => {
    const failed = context({
      fetch: record({ markdown: { requested: true, success: false, data: null, message: "blocked" } }).fetch,
    });
    await assert.rejects(failed.scrape("https://example.com"), ProviderResponseError);
    const limited = context({ fetch: record({ error_code: "KEYLESS_LIMIT_REACHED" }, 429).fetch });
    await assert.rejects(limited.search!("q"), RateLimitError);
  });
});

describe("Exa adapter", () => {
  it("reads page text from /contents and reports per-URL errors", async () => {
    const ok = record({
      results: [{ url: "https://example.com", title: "Example", text: "Body" }],
      statuses: [{ id: "https://example.com", status: "success" }],
    });
    const result = await exa({ apiKey: "k", fetch: ok.fetch }).scrape("https://example.com");
    assert.equal(ok.calls[0].url, "https://api.exa.ai/contents");
    assert.equal(ok.calls[0].headers["x-api-key"], "k");
    assert.equal(result.markdown, "Body");
    const bad = record({ results: [], statuses: [{ id: "x", status: "error", error: { tag: "CRAWL_NOT_FOUND" } }] });
    await assert.rejects(exa({ apiKey: "k", fetch: bad.fetch }).scrape("https://example.com"), /CRAWL_NOT_FOUND/);
  });

  it("extracts JSON through a schema summary", async () => {
    const { fetch } = record({ results: [{ url: "https://example.com", summary: '{"price":5}' }] });
    const result = await exa({ apiKey: "k", fetch }).extract!("https://example.com", { schema: { type: "object" } });
    assert.deepEqual(result.data, { price: 5 });
  });

  it("searches with highlights", async () => {
    const { calls, fetch } = record({ results: [{ url: "https://a.com", title: "A", highlights: ["one", "two"] }] });
    const result = await exa({ apiKey: "k", fetch }).search!("q", { limit: 3, includeDomains: ["a.com"] });
    assert.equal(calls[0].body.numResults, 3);
    assert.deepEqual(calls[0].body.includeDomains, ["a.com"]);
    assert.equal(result.results[0].snippet, "one … two");
  });
});

describe("Parallel adapter", () => {
  it("asks v1/extract for full content inside advanced_settings", async () => {
    const { calls, fetch } = record({ results: [{ url: "https://example.com", title: "E", full_content: "# Full" }] });
    const result = await parallel({ apiKey: "k", fetch }).scrape("https://example.com", { purpose: "pricing" });
    assert.equal(calls[0].url, "https://api.parallel.ai/v1/extract");
    assert.deepEqual(calls[0].body, {
      urls: ["https://example.com"],
      objective: "pricing",
      advanced_settings: { full_content: true },
    });
    assert.equal(result.markdown, "# Full");
  });

  it("rejects when the page is only in errors", async () => {
    const { fetch } = record({ results: [], errors: [{ url: "x", error_type: "fetch_error" }] });
    await assert.rejects(parallel({ apiKey: "k", fetch }).scrape("https://example.com"), /fetch_error/);
  });

  it("sends the required search_queries", async () => {
    const { calls, fetch } = record({ results: [{ url: "https://a.com", title: "A", excerpts: ["x"] }] });
    await parallel({ apiKey: "k", fetch }).search!("q", { limit: 4, afterDate: "2026-01-01" });
    assert.deepEqual(calls[0].body.search_queries, ["q"]);
    assert.deepEqual(calls[0].body.advanced_settings, { max_results: 4, source_policy: { after_date: "2026-01-01" } });
  });
});

describe("keyless search failover", () => {
  it("reaches context.dev when Jina search refuses", async () => {
    const jina: ScrapeProvider = {
      name: "jina",
      capabilities: ["scrape", "search"],
      cost: 10,
      scrape: async () => {
        throw new RateLimitError("jina");
      },
      search: async () => {
        throw new RateLimitError("jina");
      },
    };
    const { fetch } = record({ results: [{ url: "https://a.com", title: "A" }] });
    const client = new ScrapeClient({ providers: [jina, context({ fetch })], retries: 0 });
    const result = await client.search("q");
    assert.equal(result.provider, "context");
    assert.deepEqual(result.failedOverFrom, [{ provider: "jina", reason: "429" }]);
  });
});
