// @ts-expect-error The package ships ambient types, not a module.
import domino from "@mixmark-io/domino";
import TurndownService from "turndown";

/** The slice of the DOM used here. The package builds without the `dom` lib. */
interface Element {
  textContent: string | null;
  innerHTML: string;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  querySelector(selector: string): Element | null;
  querySelectorAll(selector: string): ArrayLike<Element>;
  remove(): void;
}
interface Document extends Omit<Element, "getAttribute" | "setAttribute" | "remove"> {
  documentElement: Element & { outerHTML: string };
  body: Element | null;
}

const turndown = new TurndownService({
  headingStyle: "atx",
  codeBlockStyle: "fenced",
  bulletListMarker: "-",
  hr: "---",
});

turndown.remove(["script", "style", "noscript", "iframe", "form"]);

turndown.addRule("preCode", {
  filter: (node) => node.nodeName === "PRE",
  replacement: (_content, node) => {
    const el = node as unknown as { textContent?: string; querySelector?: (s: string) => { className?: string } | null };
    const code = el.querySelector?.("code");
    const lang = String(code?.className ?? "").replace(/^language-/, "").split(" ")[0] || "";
    const text = (el.textContent ?? "").replace(/\n$/, "");
    return `\n\n\`\`\`${lang}\n${text}\n\`\`\`\n\n`;
  },
});

const BOILERPLATE = "script, style, noscript, iframe, svg, canvas, form, nav, footer, header, aside, [role='navigation'], [role='banner'], [role='contentinfo'], .cookie, .cookie-banner, #cookie-banner, .ads, .advertisement, .sidebar, .share, .social, .comments, #comments";

export interface HtmlDocument {
  title: string;
  description: string;
  ogImage: string;
  language: string;
  canonicalUrl?: string;
  html: string;
  mainHtml: string;
  text: string;
  links: string[];
  images: string[];
}

export function parseHtml(html: string, pageUrl: string, onlyMainContent = true): HtmlDocument {
  const doc = domino.createDocument(html) as unknown as Document;
  const attr = (selector: string, name: string) => doc.querySelector(selector)?.getAttribute(name)?.trim();
  const textOf = (selector: string) => doc.querySelector(selector)?.textContent?.trim();

  const title = attr("meta[property='og:title']", "content") || textOf("title") || textOf("h1") || "";
  const description =
    attr("meta[name='description']", "content") || attr("meta[property='og:description']", "content") || "";
  const ogImage = attr("meta[property='og:image']", "content") || "";
  const language = attr("html", "lang") || "";
  const canonicalUrl = attr("link[rel='canonical']", "href");

  for (const node of Array.from(doc.querySelectorAll(BOILERPLATE))) node.remove();

  const links = new Set<string>();
  const images = new Set<string>();
  // Resolve URLs in place, so links in the markdown still work once it leaves the page.
  for (const node of Array.from(doc.querySelectorAll("a[href]"))) {
    const href = absolutize(pageUrl, node.getAttribute("href"));
    if (!href) continue;
    links.add(href);
    node.setAttribute("href", href);
    // Icon-only links leave `[ ](url)` behind and say nothing.
    if (!node.textContent?.trim() && !node.querySelector("img[alt]:not([alt=''])")) node.remove();
  }
  for (const node of Array.from(doc.querySelectorAll("img[src]"))) {
    const src = absolutize(pageUrl, node.getAttribute("src"));
    if (!src) continue;
    images.add(src);
    node.setAttribute("src", src);
  }

  const body = doc.body?.innerHTML || doc.documentElement.outerHTML;
  const mainHtml = onlyMainContent ? pickMainHtml(doc) || body : body;
  const text = markdownToText(htmlToMarkdown(mainHtml));

  return {
    title,
    description,
    ogImage,
    language,
    canonicalUrl: canonicalUrl ? absolutize(pageUrl, canonicalUrl) : undefined,
    html,
    mainHtml,
    text,
    links: [...links],
    images: [...images],
  };
}

export function htmlToMarkdown(html: string): string {
  const markdown = turndown.turndown(html || "");
  return markdown
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

export function markdownToText(markdown: string): string {
  return markdown
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/[*_`~]/g, "")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

function pickMainHtml(doc: Document): string | undefined {
  const candidates = [
    "article",
    "main",
    "[role='main']",
    "#content",
    "#main",
    ".post-content",
    ".entry-content",
    ".article-content",
    ".markdown-body",
    ".prose",
  ];
  for (const selector of candidates) {
    const node = doc.querySelector(selector);
    if (node && textLen(node) > 80) return node.innerHTML;
  }

  let best: { node: Element; score: number } | undefined;
  for (const node of Array.from(doc.querySelectorAll("div, section"))) {
    const score = textLen(node) - node.querySelectorAll("a").length * 20;
    if (!best || score > best.score) best = { node, score };
  }
  return best && best.score > 120 ? best.node.innerHTML : undefined;
}

function textLen(node: Element): number {
  return (node.textContent ?? "").replace(/\s+/g, " ").trim().length;
}

function absolutize(base: string, href: string | null): string | undefined {
  if (!href || href.startsWith("javascript:") || href.startsWith("mailto:") || href.startsWith("#")) {
    return undefined;
  }
  try {
    return new URL(href, base).href;
  } catch {
    return undefined;
  }
}
