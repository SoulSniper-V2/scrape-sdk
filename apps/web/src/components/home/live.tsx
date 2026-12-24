"use client";

import { useRef, useState } from "react";
import { PROVIDERS } from "@/lib/providers";
import { Wire } from "./wire";
import { Copy } from "./copy";

const LIVE = ["jina", "context", "local"].map((id) => PROVIDERS.find((provider) => provider.id === id)!);
const START = "https://en.wikipedia.org/wiki/Wire_stripper";

interface Result {
  url: string;
  title: string;
  markdown: string;
  provider: string;
  latencyMs: number;
  failedOverFrom?: Array<{ provider: string; reason: string }>;
}

export function Live() {
  const [url, setUrl] = useState(START);
  const [cuts, setCuts] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState("");
  const request = useRef<AbortController>(undefined);
  const active = LIVE.find((provider) => cuts[provider.id] === undefined)?.id;

  async function read(nextCuts = cuts) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`,
          cut: Object.keys(nextCuts),
        }),
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The page did not arrive");
      setResult(data);
    } catch (caught) {
      if (controller.signal.aborted) return;
      setResult(undefined);
      setError(caught instanceof Error ? caught.message : "The page did not arrive");
    }
    if (request.current === controller) setBusy(false);
  }

  function toggle(id: string, x: number) {
    const next = { ...cuts };
    if (next[id] === undefined) next[id] = x;
    else delete next[id];
    setCuts(next);
    if (result || error) void read(next);
  }

  const line = result ? result.markdown.replace(/\s+/g, " ").slice(0, 260) + "   " : `${url}   `.repeat(6);

  return (
    <div className="live">
      <form
        className="live-form"
        onSubmit={(event) => {
          event.preventDefault();
          void read();
        }}
      >
        <label htmlFor="live-url" className="sr-only">Page to read</label>
        <input
          id="live-url"
          type="text"
          inputMode="url"
          autoComplete="url"
          autoCapitalize="none"
          spellCheck={false}
          value={url}
          onChange={(event) => setUrl(event.target.value)}
        />
        <button type="submit" className="button" disabled={busy || !url.trim()}>
          {busy ? "Reading" : "Read page"}
        </button>
      </form>
      <div className="cable live-cable" role="group" aria-label="The three providers that need no key" data-busy={busy || undefined}>
        {LIVE.map((provider, i) => (
          <Wire
            key={provider.id}
            index={i + 4}
            name={provider.id}
            color={provider.color}
            on={provider.on}
            cutAt={cuts[provider.id]}
            reason="cut"
            active={provider.id === active && busy}
            text={line}
            onToggle={(x) => toggle(provider.id, x)}
          />
        ))}
      </div>
      <div className="live-result" aria-live="polite">
        {error ? (
          <p className="live-note">{error}</p>
        ) : result ? (
          <>
            <div className="live-meta">
              <p className="receipt">
                via {result.provider} in {result.latencyMs}ms
                {result.failedOverFrom?.length
                  ? ` (${result.failedOverFrom.map((hop) => `${hop.provider} ${hop.reason}`).join(" → ")})`
                  : ""}
              </p>
              <Copy text={result.markdown} className="copy-plain">{result.markdown.length.toLocaleString("en")} characters</Copy>
            </div>
            <pre tabIndex={0}>{result.markdown}</pre>
          </>
        ) : (
          <p className="live-note">The cable at the top runs the real client over stand-in providers. These three are live, on our server, with no keys. Cut one and read again.</p>
        )}
      </div>
    </div>
  );
}
