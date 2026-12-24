import type { Metadata } from "next";
import Link from "next/link";
import { ScrapeLogo } from "@/components/scrape-logo";
import { Copy } from "@/components/home/copy";
import { HeroCable } from "@/components/home/hero-cable";
import { Live } from "@/components/home/live";
import { ProviderRows } from "@/components/home/rows";
import { cableVars, wireGradient } from "@/lib/cable";
import { homeMarkdown } from "@/lib/llms-index";
import { PROVIDERS } from "@/lib/providers";
import "./home.css";

export const metadata: Metadata = { alternates: { canonical: "/", types: { "text/markdown": "/index.md" } } };

const REPO = "https://github.com/SoulSniper-V2/scrape-sdk";

const LINKS: Array<{ label: string; note: string; href: string }> = [
  { label: "Docs", note: "Start in one minute", href: "/docs/quickstart" },
  { label: "Providers", note: "Ten, side by side", href: "/docs/providers" },
  { label: "Failover", note: "What moves on, what stops", href: "/docs/how-it-works" },
  { label: "MCP server", note: "npx -y scrape-sdk-mcp", href: "/docs/guides/model-context-protocol" },
  { label: "AI SDK tools", note: "createTools(client)", href: "/docs/guides/vercel-ai-sdk" },
  { label: "llms.txt", note: "The index your agent wants", href: "/llms.txt" },
  { label: "This page as markdown", note: "/index.md", href: "/index.md" },
  { label: "GitHub", note: "MIT, issues open", href: REPO },
  { label: "npm", note: "scrape-sdk", href: "https://www.npmjs.com/package/scrape-sdk" },
  { label: "Made by Arush", note: "@be_arsh on X", href: "https://x.com/be_arsh" },
];

const AGENT_WAYS = [
  { title: "MCP server", body: "Read, search, map, crawl and extract as tools in Claude Code, Codex or Cursor.", copy: "npx -y scrape-sdk-mcp" },
  { title: "Command line", body: "Prints its own instructions, so they always match the version installed.", copy: "npx scrape-sdk instructions" },
  { title: "Skill", body: "Teaches a coding agent when to scrape, when to map and when to stop.", copy: "npx skills add SoulSniper-V2/scrape-sdk" },
];

export default function Home() {
  const markdown = homeMarkdown();
  return (
    <div className="home" style={cableVars}>
      <a href="#main" className="skip">Skip to content</a>
      <header className="nav shell">
        <Link href="/" className="brand"><ScrapeLogo className="logo" />scrape-sdk</Link>
        <nav aria-label="Main">
          <Link href="/docs">Docs</Link>
          <Link href="/docs/providers" className="wide">Providers</Link>
          <Link href="/docs/agents">For agents</Link>
          <a href={REPO}>GitHub</a>
        </nav>
      </header>

      <main id="main">
        <section className="hero">
          <h1 className="shell">
            <span>Cut a wire.</span> <span>The page still arrives.</span>
          </h1>
          <HeroCable />
          <div className="shell hero-foot">
            <div className="hero-say">
              <p>scrape-sdk reads any web page as markdown. When one provider fails, the next takes over.</p>
              <div className="hero-do">
                <Copy text="npm install scrape-sdk" />
                <Link href="/docs/quickstart" className="button">Read the quickstart</Link>
              </div>
            </div>
          </div>
        </section>

        <section className="chain shell" aria-labelledby="chain-title">
          <div className="chain-head">
            <span className="spine spine-right" aria-hidden="true" />
            <div>
              <h2 id="chain-title">Ten providers, one cable</h2>
              <p>They are tried top to bottom. Set a key and that wire goes live. Set none and context.dev, Jina and Local still work.</p>
            </div>
          </div>
          <ProviderRows />
        </section>

        <section className="call" aria-labelledby="call-title">
          <div className="shell call-in">
            <div className="spine-cell" aria-hidden="true">
              <span className="spine" />
              <span className="crimp crimp-flat" />
            </div>
            <div className="call-copy">
              <h2 id="call-title">Same call, whoever answers</h2>
              <pre className="code"><code>
                <i>import</i> {"{ scrape }"} <i>from</i> <b>&quot;scrape-sdk&quot;</b>;{"\n\n"}
                <i>const</i> page = <i>await</i> scrape(<b>&quot;https://en.wikipedia.org/wiki/Ribbon_cable&quot;</b>);
              </code></pre>
              <dl className="fields">
                <div><dt>page.markdown</dt><dd>The whole page. Nobody summarised it.</dd></div>
                <div><dt>page.provider</dt><dd><code>&quot;context&quot;</code></dd></div>
                <div><dt>page.latencyMs</dt><dd><code>1442</code></dd></div>
                <div><dt>page.failedOverFrom</dt><dd><code>{'[{ provider: "jina", reason: "auth" }]'}</code></dd></div>
              </dl>
              <p className="aside">
                That is a real run with no keys set. Jina refused the network, so context.dev answered.
              </p>
            </div>
          </div>
          <div className="call-fold" aria-hidden="true"><span className="fold-down" /><span className="fold-across" /></div>
        </section>

        <section className="try" aria-labelledby="try-title">
          <h2 id="try-title" className="shell">Now read one of yours</h2>
          <Live />
        </section>

        <section className="agents shell" aria-labelledby="agents-title">
          <div className="agents-head">
            <h2 id="agents-title">Your agent gets a page of its own</h2>
            <p>Ask this site for markdown and it answers in markdown. So does every page of the docs.</p>
          </div>
          <div className="agents-view">
            <Copy text="curl -H 'Accept: text/markdown' https://www.scrape-sdk.com" className="copy-block" />
            <pre tabIndex={0}>{markdown}</pre>
          </div>
          <ul className="ways">
            {AGENT_WAYS.map((way) => (
              <li key={way.title}>
                <h3>{way.title}</h3>
                <p>{way.body}</p>
                <Copy text={way.copy} />
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="end">
        {LINKS.map((link, i) => (
          <a key={link.label} href={link.href} style={{ background: wireGradient(PROVIDERS[i].color, "to bottom"), color: PROVIDERS[i].on }}>
            <span className="shell">
              <b>{link.label}</b>
              <span>{link.note}</span>
            </span>
          </a>
        ))}
      </footer>
    </div>
  );
}
