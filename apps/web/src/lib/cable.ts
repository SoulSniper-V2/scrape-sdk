import type { CSSProperties } from "react";
import { PROVIDERS } from "./providers";

function mix(hex: string, target: number, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const channel = (shift: number) => {
    const value = (n >> shift) & 255;
    return Math.round(value + (target - value) * amount);
  };
  return `rgb(${channel(16)} ${channel(8)} ${channel(0)})`;
}

/** Light falls from the top left, so 0 is the lit edge of a conductor and 1 the shaded one. */
function profile(color: string): Array<[number, string]> {
  return [
    [0, mix(color, 0, 0.34)],
    [0.07, mix(color, 0, 0.08)],
    [0.22, mix(color, 255, 0.26)],
    [0.32, mix(color, 255, 0.36)],
    [0.44, mix(color, 255, 0.1)],
    [0.68, color],
    [0.9, mix(color, 0, 0.2)],
    [1, mix(color, 0, 0.46)],
  ];
}

export function wireGradient(color: string, direction: "to bottom" | "to right"): string {
  return `linear-gradient(${direction}, ${profile(color)
    .map(([at, c]) => `${c} ${(at * 100).toFixed(1)}%`)
    .join(", ")})`;
}

/** The same cross-section swept through a quarter turn. `lit` says which side faces the light. */
export function wireTurn(color: string, at: string, lit: "inner" | "outer"): string {
  const stops = profile(color)
    .map(([p, c]) => [lit === "inner" ? p : 1 - p, c] as const)
    .sort((a, b) => a[0] - b[0])
    .map(([p, c]) => `${c} calc(var(--turn) + var(--w) * ${p})`)
    .join(", ");
  return `radial-gradient(circle at ${at}, transparent calc(var(--turn) - 0.4px), ${stops}, transparent calc(var(--turn) + var(--w) + 0.4px))`;
}

export function ribbonGradient(direction: "to bottom" | "to right"): string {
  const count = PROVIDERS.length;
  const stops = PROVIDERS.flatMap((provider, i) =>
    profile(provider.color).map(([at, c]) => `${c} ${(((i + at) / count) * 100).toFixed(2)}%`)
  );
  return `linear-gradient(${direction}, ${stops.join(", ")})`;
}

export const cableVars = {
  "--ribbon-across": ribbonGradient("to bottom"),
  "--ribbon-down": ribbonGradient("to right"),
} as CSSProperties;
