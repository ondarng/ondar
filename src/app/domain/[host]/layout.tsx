import type { Metadata } from "next";
import React from "react";
import { resolveSlugForCustomHost } from "@/lib/resolveCustomDomainSlug";
import { buildStorefrontIconsMetadata } from "@/lib/storefrontFavicon";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ host: string }>;
}): Promise<Metadata> {
  const { host } = await params;
  const slug = await resolveSlugForCustomHost(host);
  return buildStorefrontIconsMetadata(slug);
}

export default function CustomDomainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
