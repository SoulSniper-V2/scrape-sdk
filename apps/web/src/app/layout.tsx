import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Provider } from "@/components/provider";
import { fontVariables } from "@/lib/fonts";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const description =
  "Read any web page as markdown. One TypeScript client over ten providers. When one fails, the next takes over.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "scrape-sdk: cut a wire, the page still arrives", template: "%s · scrape-sdk" },
  description,
  openGraph: { siteName: "scrape-sdk", type: "website", description, images: [{ url: "/og.png", width: 1200, height: 630, alt: "Cut a wire. The page still arrives. Ten coloured wires carry a page to a sheet of markdown, and one of them is cut." }] },
  twitter: { card: "summary_large_image", creator: "@be_arsh" },
};

export const viewport: Viewport = { themeColor: "#dfe5ea" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <body>
        <Provider>{children}</Provider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
