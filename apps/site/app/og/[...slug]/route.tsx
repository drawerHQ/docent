import { ImageResponse } from "next/og";
import { OgCard } from "@/components/brand/og-card";
import { docsOgSlug } from "@/lib/og-path";
import { source } from "@/lib/source";

export const dynamic = "force-static";

export function generateStaticParams(): { slug: string[] }[] {
  return source.generateParams().map((params) => ({
    slug: docsOgSlug(params.slug),
  }));
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string[] }> },
): Promise<ImageResponse> {
  const { slug } = await context.params;
  const parts = slug.map((part, index) =>
    index === slug.length - 1 ? part.replace(/\.png$/, "") : part,
  );
  const pageSlug = parts.slice(1);
  const page = source.getPage(pageSlug.length > 0 ? pageSlug : undefined);
  const title = page?.data.title;
  const detail = page?.data.description;
  if (!page || parts[0] !== "docs" || !title || !detail) {
    throw new Error(`No OG image for /${slug.join("/")}`);
  }
  return new ImageResponse(<OgCard title={title} detail={detail} />, {
    width: 1200,
    height: 630,
  });
}
