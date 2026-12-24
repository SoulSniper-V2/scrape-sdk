"use client";

import { useEffect, useRef, useState } from "react";
import type { ScrapeProvider } from "scrape-sdk";
import { PROVIDERS } from "@/lib/providers";
import { DEMO_BLOCKS, DEMO_LINE, DEMO_MARKDOWN, DEMO_URL } from "@/lib/demo-page";
import { Wire } from "./wire";

const NAMES = PROVIDERS.map((provider) => provider.id);
/** The error each stand-in throws once its wire is cut. */
const FAILS: Record<string, "429" | "503" | "timeout" | "auth"> = {
  firecrawl: "429", tinyfish: "503", tavily: "429", context: "429", exa: "auth",
  parallel: "timeout", spider: "503", browserbase: "timeout", jina: "auth", local: "503",
};

type Outcome = { ok: true; provider: string; receipt: string } | { ok: false; message: string };

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs the published client over stand-in providers, so the receipt is the library's own. */
async function run(cut: ReadonlySet<string>): Promise<Outcome> {
  const sdk = await import("scrape-sdk");
  const providers = NAMES.map((name): ScrapeProvider => ({
    name,
    capabilities: ["scrape"],
    cost: 0,
    async scrape(url) {
      const startedAt = performance.now();
      await wait(cut.has(name) ? 18 : 120);
      if (cut.has(name)) {
        const kind = FAILS[name];
        if (kind === "429") throw new sdk.RateLimitError(name);
        if (kind === "auth") throw new sdk.AuthError(name);
        if (kind === "timeout") throw new sdk.TimeoutError(name, 18);
        throw new sdk.ScrapeError("HTTP 503", name, 503, true);
      }
      return {
        url, title: "Ribbon cable", markdown: DEMO_MARKDOWN, metadata: {},
        provider: name, latencyMs: Math.round(performance.now() - startedAt),
      };
    },
  }));
  const client = new sdk.ScrapeClient({ providers, retries: 0, cache: false });
  try {
    const page = await client.scrape(DEMO_URL, { preferLlmsTxt: false });
    return { ok: true, provider: page.provider, receipt: sdk.viaLine(page) };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
}

export function HeroCable() {
  const [cuts, setCuts] = useState<Record<string, number>>({});
  const [outcome, setOutcome] = useState<Outcome>({ ok: true, provider: "firecrawl", receipt: "via firecrawl" });
  const [runId, setRunId] = useState(0);
  const latest = useRef(0);
  const active = NAMES.find((name) => cuts[name] === undefined);

  // Fetch the client while the visitor is still reading, so the first cut answers at once.
  useEffect(() => {
    const timer = setTimeout(() => void import("scrape-sdk"), 1200);
    return () => clearTimeout(timer);
  }, []);

  // Show the idea once: the first wire goes, the second one answers. Any click cancels it.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (latest.current === 0) update({ firecrawl: Math.round(window.innerWidth * 0.3) + 60 });
    }, 2300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function update(next: Record<string, number>) {
    setCuts(next);
    const id = ++latest.current;
    void run(new Set(Object.keys(next))).then((result) => {
      if (id !== latest.current) return;
      setOutcome(result);
      setRunId(id);
    });
  }

  function toggle(name: string, x: number) {
    const next = { ...cuts };
    if (next[name] === undefined) next[name] = x;
    else delete next[name];
    update(next);
  }

  return (
    <div className="hero-cable">
      <div className="cable" role="group" aria-label="Ten providers. Cut one and the next takes over.">
        {PROVIDERS.map((provider, i) => (
          <Wire
            key={provider.id}
            index={i}
            name={provider.id}
            color={provider.color}
            on={provider.on}
            cutAt={cuts[provider.id]}
            reason={FAILS[provider.id]}
            active={provider.id === active}
            text={DEMO_LINE}
            onToggle={(x) => toggle(provider.id, x)}
          />
        ))}
      </div>
      <div className="cable-fold" aria-hidden="true" />

      <div className="tap">
        <span className="crimp" aria-hidden="true" />
        <div className="sheet" data-failed={!outcome.ok || undefined}>
          {!("message" in outcome) ? (
            <div className="sheet-body" key={runId}>
              {DEMO_BLOCKS.map((block, i) =>
                block.kind === "p" ? (
                  <p key={i} style={{ animationDelay: `${i * 60}ms` }}>{block.text}</p>
                ) : (
                  <p key={i} className={block.kind} style={{ animationDelay: `${i * 60}ms` }}>
                    <span>{block.kind === "h1" ? "# " : "## "}</span>
                    {block.text}
                  </p>
                )
              )}
            </div>
          ) : (
            <div className="sheet-body sheet-error">
              <p className="h1">AllProvidersFailedError</p>
              <p>You cut all ten. The error keeps each reason:</p>
              <p className="mono">{outcome.message.replace("All scrape providers failed: ", "")}</p>
              <button type="button" className="mend" onClick={() => update({})}>Mend the cable</button>
            </div>
          )}
          <p className="receipt" aria-live="polite">{outcome.ok ? outcome.receipt : "nothing arrived"}</p>
        </div>
      </div>
    </div>
  );
}
