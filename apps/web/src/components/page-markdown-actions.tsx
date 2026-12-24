"use client";

import { useState } from "react";

export function PageMarkdownActions({ markdownUrl }: { markdownUrl: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");

  async function copyMarkdown() {
    try {
      const response = await fetch(markdownUrl);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await navigator.clipboard.writeText(await response.text());
      setState("done");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 1600);
  }

  return (
    <div className="docs-actions">
      <button type="button" onClick={() => void copyMarkdown()} aria-live="polite">
        {state === "done" ? "Copied" : state === "failed" ? "Could not copy" : "Copy for your agent"}
      </button>
      <a href={markdownUrl}>Open as markdown</a>
    </div>
  );
}
