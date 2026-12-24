/**
 * What `scrape()` returned for https://en.wikipedia.org/wiki/Ribbon_cable on 2026-12-23,
 * shortened to three paragraphs with link targets and footnotes removed.
 * Text: Wikipedia contributors, CC BY-SA 4.0.
 */
export const DEMO_URL = "https://en.wikipedia.org/wiki/Ribbon_cable";

export const DEMO_BLOCKS: Array<{ kind: "h1" | "h2" | "p"; text: string }> = [
  { kind: "h1", text: "Ribbon cable" },
  { kind: "p", text: "A ribbon cable is a cable with many conducting wires running parallel to each other on the same flat plane. As a result, the cable is wide and flat." },
  { kind: "h2", text: "History" },
  { kind: "p", text: "Many-wire ribbon cable was invented in 1956 by Cicoil Corporation, a company based in Chatsworth, California." },
  { kind: "p", text: "The company's engineers figured out how to use a new material, silicone rubber, to 'mold' a flat cable containing multiple conductors of the same size." },
];

export const DEMO_MARKDOWN = DEMO_BLOCKS.map((block) =>
  block.kind === "h1" ? `# ${block.text}` : block.kind === "h2" ? `## ${block.text}` : block.text
).join("\n\n");

export const DEMO_LINE = DEMO_MARKDOWN.replace(/\n+/g, "  ") + "   ";
