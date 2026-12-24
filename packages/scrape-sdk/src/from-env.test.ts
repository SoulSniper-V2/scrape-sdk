import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { fromEnv } from "./from-env.js";

const ENV_KEYS = [
  "FIRECRAWL_API_KEY",
  "FIRECRAWL_KEY",
  "FIRECRAWL_KEYLESS",
  "TINYFISH_API_KEY",
  "TINYFISH_AGENT",
  "TAVILY_API_KEY",
  "SPIDER_API_KEY",
  "SPIDER_KEY",
  "BROWSERBASE_API_KEY",
  "JINA_API_KEY",
  "JINA_KEY",
  "CONTEXT_DEV_API_KEY",
  "CONTEXT_API_KEY",
  "CONTEXT_KEYLESS",
  "EXA_API_KEY",
  "PARALLEL_API_KEY",
];

describe("fromEnv provider discovery", () => {
  it("keeps Firecrawl Keyless opt-in while discovering TinyFish from its API key", () => {
    const snapshot = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
    try {
      for (const key of ENV_KEYS) delete process.env[key];

      assert.deepEqual(fromEnv({ cache: false }).listProviders(), ["jina", "context", "local"]);
      assert.deepEqual(fromEnv({ cache: false, firecrawlKeyless: true }).listProviders(), [
        "firecrawl",
        "jina",
        "context",
        "local",
      ]);

      process.env.TINYFISH_API_KEY = "tf-test";
      assert.deepEqual(fromEnv({ cache: false }).listProviders(), ["tinyfish", "jina", "context", "local"]);
      process.env.TINYFISH_AGENT = "1";
      const client = fromEnv({ cache: false, tinyfishAgent: true });
      assert.deepEqual(client.listProviders(), ["tinyfish", "jina", "context", "local"]);
      assert.equal(client.supports("agent"), true);
      delete process.env.TINYFISH_API_KEY;

      process.env.CONTEXT_KEYLESS = "0";
      assert.deepEqual(fromEnv({ cache: false }).listProviders(), ["jina", "local"]);
      assert.deepEqual(fromEnv({ cache: false, contextKeyless: true }).listProviders(), ["jina", "context", "local"]);

      process.env.CONTEXT_DEV_API_KEY = "ctx-test";
      process.env.EXA_API_KEY = "exa-test";
      process.env.PARALLEL_API_KEY = "parallel-test";
      assert.deepEqual(fromEnv({ cache: false }).listProviders(), ["context", "exa", "parallel", "jina", "local"]);
    } finally {
      for (const key of ENV_KEYS) {
        const value = snapshot[key];
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });
});
