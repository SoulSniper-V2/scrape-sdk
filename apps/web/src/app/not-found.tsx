import Link from "next/link";
import { ScrapeLogo } from "@/components/scrape-logo";
import { cableVars } from "@/lib/cable";
import "./home.css";

export default function NotFound() {
  return (
    <div className="home lost" style={cableVars}>
      <header className="nav shell">
        <Link href="/" className="brand"><ScrapeLogo className="logo" />scrape-sdk</Link>
      </header>
      <main className="shell">
        <h1>This wire goes nowhere.</h1>
        <p>There is no page at this address, and no provider can fix that.</p>
        <Link href="/docs" className="button">Go to the docs</Link>
      </main>
      <div className="lost-cable" aria-hidden="true" />
    </div>
  );
}
