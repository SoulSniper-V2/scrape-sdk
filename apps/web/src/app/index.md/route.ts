import { homeMarkdown } from "@/lib/llms-index";
import { MARKDOWN_HEADERS } from "@/lib/site";

export const revalidate = false;

export function GET() {
  return new Response(homeMarkdown(), { headers: MARKDOWN_HEADERS });
}
