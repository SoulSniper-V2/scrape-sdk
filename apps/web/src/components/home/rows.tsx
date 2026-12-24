import Link from "next/link";
import type { CSSProperties } from "react";
import { PROVIDERS } from "@/lib/providers";
import { wireGradient, wireTurn } from "@/lib/cable";

/**
 * The cable comes down on the right, each row peels one conductor off and carries it across,
 * and the ten meet again on the left.
 */
export function ProviderRows() {
  return (
    <ol className="rows">
      {PROVIDERS.map((provider, i) => {
        const style = {
          "--i": i,
          "--across": wireGradient(provider.color, "to bottom"),
          "--down": wireGradient(provider.color, "to right"),
          "--prev": i > 0 ? wireGradient(PROVIDERS[i - 1].color, "to right") : "none",
          "--turn-right": wireTurn(provider.color, "0% 0%", "inner"),
          "--turn-left": wireTurn(provider.color, "100% 100%", "outer"),
        } as CSSProperties;
        return (
          <li key={provider.id} className="row" style={style}>
            <span className="row-in" aria-hidden="true" />
            <span className="row-out" aria-hidden="true" />
            {i > 0 ? <span className="row-rest" aria-hidden="true" /> : null}
            <span className="row-drop" aria-hidden="true" />
            <span className="row-turn-r" aria-hidden="true" />
            <span className="row-wire" aria-hidden="true" />
            <span className="row-turn-l" aria-hidden="true" />
            <Link href={`/docs/providers/${provider.id}`} className="row-link">
              <span className="row-name">{provider.label}</span>
              <span className="row-line">{provider.line}</span>
              <span className="row-does">{provider.does.join(", ")}</span>
              <span className="row-key">
                {provider.key === "none" ? "no key needed" : provider.key === "optional" ? "key optional" : provider.env}
              </span>
            </Link>
          </li>
        );
      })}
      <li className="rows-end" aria-hidden="true" />
    </ol>
  );
}
