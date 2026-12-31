import React from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { TrackOrderClient } from "@/components/storefront/customer/TrackOrderClient";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const profile = await prisma.businessProfile.findFirst({
    where: { slug: { equals: slug.toLowerCase().trim(), mode: "insensitive" } },
    select: { businessName: true },
  });
  return {
    title: profile ? `Track Order — ${profile.businessName}` : "Track Order — Ondar",
    robots: { index: false, follow: false },
  };
}

export default async function StorefrontTrackPage({ params }: Props) {
  const { slug } = await params;
  const cleanSlug = (slug || "").toLowerCase().trim();
  const profile = await prisma.businessProfile.findFirst({
    where: { slug: { equals: cleanSlug, mode: "insensitive" } },
    select: { businessName: true, brandColor: true },
  });

  if (!profile) {
    notFound();
  }

  return (
    <TrackOrderClient
      businessName={profile.businessName}
      storeSlug={cleanSlug}
      brandColor={profile.brandColor}
    />
  );
}
