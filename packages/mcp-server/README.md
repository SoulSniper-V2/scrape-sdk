# scrape-sdk-mcp

Read, search, map, crawl and extract web pages as tools in your coding agent. Pages come back as markdown, not as a summary. When one provider fails, the next takes over.

```bash
claude mcp add scrape-sdk -- npx -y scrape-sdk-mcp
codex mcp add scrape-sdk -- npx -y scrape-sdk-mcp
```

Anywhere else:

```json
{
  "mcpServers": {
    "scrape-sdk": {
      "command": "npx",
      "args": ["-y", "scrape-sdk-mcp"]
    }
  }
}
```

It works with no keys. To add a provider, put its key in an `env` block: `FIRECRAWL_API_KEY`, `TINYFISH_API_KEY`, `TAVILY_API_KEY`, `CONTEXT_DEV_API_KEY`, `EXA_API_KEY`, `PARALLEL_API_KEY`, `SPIDER_API_KEY`, `BROWSERBASE_API_KEY` or `JINA_API_KEY`.

| Tool | Listed when |
| :--- | :--- |
| `scrape_url` | Always. Returns up to 20,000 characters unless you raise `maxChars` |
| `search_web` | Always, unless keyless providers are turned off |
| `map_site` | Firecrawl is configured |
| `crawl_site` | Firecrawl, Spider or a context.dev key is configured |
| `extract_json` | Firecrawl, Exa, Browserbase or a context.dev key is configured |
| `run_web_agent` | A TinyFish key and `TINYFISH_AGENT=1`. Metered |

Docs: [scrape-sdk.com/docs/guides/model-context-protocol](https://www.scrape-sdk.com/docs/guides/model-context-protocol)

MIT
