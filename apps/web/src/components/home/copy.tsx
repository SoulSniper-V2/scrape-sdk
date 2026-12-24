"use client";

import { useRef, useState } from "react";

export function Copy({ text, className, children }: { text: string; className?: string; children?: React.ReactNode }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("done");
    } catch {
      setState("failed");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 1600);
  }

  return (
    <button type="button" className={`copy ${className ?? ""}`} onClick={copy} aria-label={`Copy ${text}`}>
      <code>{children ?? text}</code>
      <span className="copy-state" aria-live="polite">
        {state === "done" ? "Copied" : state === "failed" ? "Select it" : "Copy"}
      </span>
    </button>
  );
}
