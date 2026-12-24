import { DocsLayout } from "fumadocs-ui/layouts/docs";
import { source } from "@/lib/source";
import { cableVars } from "@/lib/cable";
import { ScrapeLogo } from "@/components/scrape-logo";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="docs" style={cableVars}>
      <div className="docs-cable" aria-hidden="true" />
      <DocsLayout
        tree={source.getPageTree()}
        nav={{
          title: (
            <span className="docs-brand">
              <ScrapeLogo className="docs-logo" />
              scrape-sdk
            </span>
          ),
          url: "/",
        }}
        githubUrl="https://github.com/SoulSniper-V2/scrape-sdk"
        sidebar={{ defaultOpenLevel: 1 }}
      >
        {children}
      </DocsLayout>
    </div>
  );
}
