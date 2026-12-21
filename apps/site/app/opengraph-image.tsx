import { ImageResponse } from "next/og";
import { OgCard } from "@/components/brand/og-card";
import { site } from "@/lib/site";

export const dynamic = "force-static";
export const alt = "docent";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image(): ImageResponse {
  return new ImageResponse(
    <OgCard title="docent" detail={site.description} />,
    {
      ...size,
    },
  );
}
