import type { Metadata } from "next";
import React from "react";
import { buildStorefrontIconsMetadata } from "@/lib/storefrontFavicon";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return buildStorefrontIconsMetadata(slug);
}

export default function StorefrontSlugLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
