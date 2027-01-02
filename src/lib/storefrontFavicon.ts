import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";

export function getStorefrontFaviconUrl(
  slug: string,
  logoUrl?: string | null,
  updatedAt?: Date | string | null
): string {
  const cleanLogo = logoUrl?.trim();
  if (!cleanLogo) {
    return "/ondar-icon.png";
  }

  if (cleanLogo.includes("res.cloudinary.com") && cleanLogo.includes("/image/upload/")) {
    const cleanPath = cleanLogo.replace("/image/upload/f_auto,q_auto/", "/image/upload/");
    return cleanPath.replace(
      "/image/upload/",
      "/image/upload/f_png,q_auto,w_192,h_192,c_pad/"
    );
  }

  if (/^https?:\/\//i.test(cleanLogo)) {
    return cleanLogo;
  }

  const v = updatedAt ? `?v=${new Date(updatedAt).getTime()}` : "";
  return `/api/images/logo/${encodeURIComponent(slug)}${v}`;
}

export async function buildStorefrontIconsMetadata(slug: string): Promise<Metadata> {
  const cleanSlug = (slug || "").toLowerCase().trim();
  if (!cleanSlug) {
    return {
      icons: {
        icon: "/ondar-icon.png",
        shortcut: "/ondar-icon.png",
        apple: "/ondar-icon.png",
      },
    };
  }

  const profile = await prisma.businessProfile.findFirst({
    where: { slug: { equals: cleanSlug, mode: "insensitive" } },
    select: { slug: true, logoUrl: true, updatedAt: true },
  });

  const faviconUrl = getStorefrontFaviconUrl(
    profile?.slug || cleanSlug,
    profile?.logoUrl,
    profile?.updatedAt
  );

  return {
    icons: {
      icon: faviconUrl,
      shortcut: faviconUrl,
      apple: faviconUrl,
    },
  };
}
