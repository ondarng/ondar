import { cache } from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";

export const resolveSlugForCustomHost = cache(async (rawHost: string): Promise<string> => {
  const decoded = decodeURIComponent(rawHost || "").toLowerCase().trim();
  const cleanHost = decoded.startsWith("www.") ? decoded.slice(4) : decoded;
  if (!cleanHost) {
    notFound();
  }

  const profile = await prisma.businessProfile.findFirst({
    where: {
      customDomain: { equals: cleanHost, mode: "insensitive" },
      customDomainVerified: true,
    },
    select: { slug: true },
  });

  if (!profile) {
    notFound();
  }

  return profile.slug;
});
