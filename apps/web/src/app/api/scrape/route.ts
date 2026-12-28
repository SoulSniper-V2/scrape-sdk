import { NextResponse } from "next/server";
import { createScrapeClient, RateLimitError, type ScrapeProvider } from "scrape-sdk";
import { context } from "scrape-sdk/context";
import { jina } from "scrape-sdk/jina";
import { local } from "scrape-sdk/local";
import { assertPublicHttpUrl, createSafeFetch, PublicUrlError, ResponseLimitError } from "./security";

export const runtime = "nodejs";

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 30;
const MAX_TRACKED_ADDRESSES = 10_000;
/** The providers that work with no key, in the order `fromEnv()` tries them. */
const KEYLESS = ["jina", "context", "local"] as const;
type Keyless = (typeof KEYLESS)[number];
const requests = new Map<string, { startedAt: number; count: number }>();

export async function POST(req: Request) {
  const clientAddress = requestAddress(req);
  if (!consumeRateLimit(clientAddress)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  let body: { url?: unknown; provider?: unknown; cut?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
  }

  if (typeof body.url !== "string" || !body.url.trim()) {
    return NextResponse.json({ error: "URL is required" }, { status: 400 });
  }
  if (body.provider !== undefined && !isKeyless(body.provider)) {
    return NextResponse.json({ error: `Unknown provider. Use one of: ${KEYLESS.join(", ")}` }, { status: 400 });
  }
  if (body.cut !== undefined && !(Array.isArray(body.cut) && body.cut.every(isKeyless))) {
    return NextResponse.json({ error: `cut must be a list of: ${KEYLESS.join(", ")}` }, { status: 400 });
  }
  const cut = new Set((body.cut as Keyless[] | undefined) ?? []);
  const first = body.provider as Keyless | undefined;

  try {
    await assertPublicHttpUrl(body.url);
    const fetchFn = createSafeFetch();
    const order = first ? [first, ...KEYLESS.filter((name) => name !== first)] : [...KEYLESS];
    const create: Record<Keyless, () => ScrapeProvider> = {
      jina: () => jina({ fetch: fetchFn }),
      context: () => context({ fetch: fetchFn }),
      local: () => local({ fetch: fetchFn }),
    };
    const client = createScrapeClient({
      // A cut provider stays in the chain and fails, so the failover you see is the real one.
      providers: order.map((name) => (cut.has(name) ? severed(create[name]()) : create[name]())),
      timeoutMs: 20_000,
      retries: 0,
      fetch: fetchFn,
      cache: false,
    });

    const result = await client.scrape(body.url, {
      format: "markdown",
      onlyMainContent: true,
      maxChars: 20_000,
      signal: req.signal,
    });
    return NextResponse.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Scrape failed";
    const status = err instanceof PublicUrlError ? 400 : err instanceof ResponseLimitError ? 413 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

function isKeyless(value: unknown): value is Keyless {
  return typeof value === "string" && (KEYLESS as readonly string[]).includes(value);
}

function severed(provider: ScrapeProvider): ScrapeProvider {
  return {
    ...provider,
    scrape: async () => {
      throw new RateLimitError(provider.name);
    },
  };
}

function requestAddress(req: Request): string {
  // Vercel overwrites X-Forwarded-For. If another proxy/CDN fronts this route, revisit this key.
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

function consumeRateLimit(address: string): boolean {
  // Fixed windows start in insertion order. A monotonic clock keeps that
  // order intact, so every entry after the first live one is also live.
  const now = performance.now();
  for (const [key, entry] of requests) {
    if (now - entry.startedAt < WINDOW_MS) break;
    requests.delete(key);
  }
  const current = requests.get(address);
  if (!current || now - current.startedAt >= WINDOW_MS) {
    if (!current && requests.size >= MAX_TRACKED_ADDRESSES) {
      const oldest = requests.keys().next().value;
      if (oldest) requests.delete(oldest);
    }
    requests.set(address, { startedAt: now, count: 1 });
    return true;
  }
  if (current.count >= MAX_REQUESTS_PER_WINDOW) return false;
  current.count += 1;
  return true;
}
