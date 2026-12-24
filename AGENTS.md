# scrape-sdk

TypeScript client that reads web pages as markdown, with failover across ten providers: Firecrawl, TinyFish, Tavily, context.dev, Exa, Parallel, Spider, Browserbase, Jina and a local reader.

## If you are using it

Run `npx scrape-sdk instructions`. In code: `import { scrape } from "scrape-sdk"`, then `await scrape(url)`.

## If you are working in this repo

- SDK: `packages/scrape-sdk`. MCP server: `packages/mcp-server`. Site: `apps/web`.
- Tests: `npm test --workspace=scrape-sdk`. Add new test files to the `test` script.
- Check adapters against the live vendor API. No placeholder markdown. No homemade JSON-RPC.
- An adapter that cannot honour an option throws `UnsupportedOptionError`. It never drops the option quietly.

## Adding a provider

1. Adapter in `packages/scrape-sdk/src/adapters`, export in `package.json`, tests.
2. Order and key in `src/from-env.ts`, entry in `src/cli/providers.ts`.
3. `apps/web/src/lib/providers.ts`, which feeds the home page, `/index.md` and `/llms.txt`. The home page draws ten wires, so an eleventh provider needs a design decision.
4. A docs page, the table in `providers/index.mdx`, both READMEs and `skills/scrape-sdk/SKILL.md`. Copy the skill to `apps/web/public/skill.md` and `apps/web/public/skills/scrape-sdk/`.
