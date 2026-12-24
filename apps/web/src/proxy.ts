import { NextRequest, NextResponse } from "next/server";

/** Same URL, two readers: browsers get HTML, anything that asks for markdown gets markdown. */
export default function proxy(request: NextRequest) {
  const accept = request.headers.get("accept") || "";
  const path = request.nextUrl.pathname.replace(/\/$/, "") || "/";
  const isFile = path.endsWith(".md") || path.endsWith(".txt");

  if (!isFile && accept.includes("text/markdown") && !accept.includes("text/html")) {
    const target = path === "/" ? "/index.md" : `${path}.md`;
    return NextResponse.rewrite(new URL(target, request.nextUrl), { headers: { Vary: "Accept" } });
  }

  const response = NextResponse.next();
  response.headers.append("Vary", "Accept");
  if (path === "/") {
    response.headers.set("Link", '</index.md>; rel="alternate"; type="text/markdown", </llms.txt>; rel="describedby"; type="text/plain"');
  }
  return response;
}

export const config = {
  matcher: ["/", "/docs", "/docs/:path*"],
};
