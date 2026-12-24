# scrape-sdk

Read any web page as markdown. One TypeScript client over ten providers. When one fails, the next takes over.

[scrape-sdk.com](https://www.scrape-sdk.com) · [Docs](https://www.scrape-sdk.com/docs) · [npm](https://www.npmjs.com/package/scrape-sdk) · [@be_arsh](https://x.com/be_arsh)

```bash
npm install scrape-sdk
```

```ts
import { scrape } from "scrape-sdk";

const page = await scrape("https://en.wikipedia.org/wiki/Ribbon_cable");

page.markdown;       // the whole page, not a summary
page.provider;       // "context"
page.failedOverFrom; // [{ provider: "jina", reason: "auth" }]
```

That works with no keys. Set a key for any provider below and it goes to the front of the chain. Your code stays the same.

Node 20 or newer, or Bun. Server-side only.

## Calls

| You have | Call |
| :--- | :--- |
| A URL | `scrape(url)` |
| A list of URLs | `scrapeMany(urls)` |
| A question | `search(query)`, then scrape the best results |
| A site, but not the page | `map(url)`, then scrape |
| A need for fields, not prose | `extract(url, { schema })` |
| A need for many pages | `crawl(url)` |
| A task that takes clicking | `agent(url, { goal })`. Metered, and off by default |

## Providers

In the order they are tried.

| | Provider | Import | Key | scrape | search | map | crawl | extract | JS |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Firecrawl | `scrape-sdk/firecrawl` | `FIRECRAWL_API_KEY` | ● | ● | ● | ● | ● | ● |
| 2 | TinyFish | `scrape-sdk/tinyfish` | `TINYFISH_API_KEY` | ● | ● | | | agent | ● |
| 3 | Tavily | `scrape-sdk/tavily` | `TAVILY_API_KEY` | ● | ● | | | | |
| 4 | context.dev | `scrape-sdk/context` | `CONTEXT_DEV_API_KEY` | ○ | ○ | | ● | ● | ● |
| 5 | Exa | `scrape-sdk/exa` | `EXA_API_KEY` | ● | ● | | | ● | |
| 6 | Parallel | `scrape-sdk/parallel` | `PARALLEL_API_KEY` | ● | ● | | | | |
| 7 | Spider | `scrape-sdk/spider` | `SPIDER_API_KEY` | ● | | | ● | | ● |
| 8 | Browserbase | `scrape-sdk/browserbase` | `BROWSERBASE_API_KEY` | ● | | | | ● | |
| 9 | Jina | `scrape-sdk/jina` | `JINA_API_KEY` | ○ | ● | | | | ○ |
| 10 | Local | `scrape-sdk/local` | none | ○ | | | | | |

● needs the key. ○ works without one.

With no keys the chain is Jina, context.dev, Local. Jina and context.dev see the URLs you ask for. To keep everything on your machine, use `local()` alone. `CONTEXT_KEYLESS=0` turns off keyless context.dev, and `FIRECRAWL_KEYLESS=1` turns on Firecrawl's free path.

## Choose the chain

```ts
import { createScrapeClient } from "scrape-sdk";
import { context } from "scrape-sdk/context";
import { firecrawl } from "scrape-sdk/firecrawl";
import { local } from "scrape-sdk/local";

const client = createScrapeClient({
  providers: [firecrawl({ apiKey: process.env.FIRECRAWL_API_KEY }), context(), local()],
  timeoutMs: 20_000,
  onFailover: (error, from, to) => console.warn(`${from} → ${to}: ${error.message}`),
});
```

Providers that cannot do an operation are skipped. If none can, you get a `CapabilityError`. If all of them fail, you get an `AllProvidersFailedError` with every reason. You never get an invented page.

## Command line

```bash
npx scrape-sdk https://example.com              # markdown to stdout, receipt to stderr
npx scrape-sdk search "ribbon cable history"
npx scrape-sdk map https://docs.firecrawl.dev
npx scrape-sdk providers                        # what is configured, and what a key would add
npx scrape-sdk instructions                     # how to use this, written for a coding agent
```

## Agents

```bash
claude mcp add scrape-sdk -- npx -y scrape-sdk-mcp
npx skills add SoulSniper-V2/scrape-sdk --skill scrape-sdk
```

Building your own agent? `createTools(client)` from `scrape-sdk/ai` returns tools for the AI SDK.

The docs have a markdown version for agents: add `.md` to any page, send `Accept: text/markdown`, or start at [llms.txt](https://www.scrape-sdk.com/llms.txt).

## Changed in 0.4

- New providers: context.dev, Exa and Parallel.
- Search works without a key.
- context.dev joins the keyless chain between Jina and Local. Set `CONTEXT_KEYLESS=0` to keep the 0.3 behaviour.
- The local reader returns absolute links and skips icon-only ones. Cheerio is gone from the dependencies.
- Tavily search honours domain and date filters.
- New commands: `scrape-sdk instructions` and `scrape-sdk providers`.
- zod 4.

## License

MIT © [Arush Wadhawan](https://x.com/be_arsh)
