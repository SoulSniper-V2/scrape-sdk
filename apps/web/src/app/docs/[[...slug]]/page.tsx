import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from "fumadocs-ui/page";
import { getMDXComponents } from "@/components/mdx";
import { PageMarkdownActions } from "@/components/page-markdown-actions";
import { wireGradient } from "@/lib/cable";
import { PROVIDERS } from "@/lib/providers";
import { markdownUrl } from "@/lib/site";
import { source } from "@/lib/source";

type Props = { params: Promise<{ slug?: string[] }> };

export default async function Page(props: Props) {
  const { slug } = await props.params;
  const page = source.getPage(slug);
  if (!page) notFound();

  const MDX = page.data.body;
  const provider = slug?.[0] === "providers" ? PROVIDERS.find((entry) => entry.id === slug[1]) : undefined;

  return (
    <DocsPage toc={page.data.toc} full={page.data.full}>
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription>{page.data.description}</DocsDescription>
      {provider ? (
        <div className="docs-wire" style={{ background: wireGradient(provider.color, "to bottom") }}>
          <span>{provider.env ?? "no key needed"}</span>
        </div>
      ) : null}
      <PageMarkdownActions markdownUrl={markdownUrl(page.url)} />
      <DocsBody>
        <MDX components={getMDXComponents()} />
      </DocsBody>
    </DocsPage>
  );
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug } = await props.params;
  const page = source.getPage(slug);
  if (!page) return {};
  return {
    title: page.data.title,
    description: page.data.description,
    alternates: { canonical: page.url, types: { "text/markdown": markdownUrl(page.url) } },
  };
}

export async function generateStaticParams() {
  return source.generateParams();
}
