import { redirect } from "next/navigation";
import { getCurrentMerchant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TemplateSelectorClient } from "@/components/storefront/TemplateSelectorClient";

export default async function TemplatesPage() {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    redirect("/login");
  }

  const profile = await prisma.businessProfile.findUnique({
    where: { merchantId: merchant.id },
    select: {
      templateId: true,
      slug: true,
      businessName: true,
      description: true,
      announcementText: true,
      logoUrl: true,
      brandColor: true,
      bannerImageUrl: true,
      bannerImages: true,
      bannerOverlayEnabled: true,
      bannerMotionStyle: true,
      bannerTitle: true,
      bannerSubtitle: true,
      city: true,
      state: true,
    },
  });

  return (
    <TemplateSelectorClient
      currentTemplateId={profile?.templateId || "default"}
      storeSlug={profile?.slug || "shop"}
      businessName={profile?.businessName || "My Store"}
      description={profile?.description}
      announcementText={profile?.announcementText}
      logoUrl={profile?.logoUrl}
      brandColor={profile?.brandColor}
      bannerImageUrl={profile?.bannerImageUrl}
      bannerImages={profile?.bannerImages || []}
      bannerOverlayEnabled={profile?.bannerOverlayEnabled ?? true}
      bannerMotionStyle={profile?.bannerMotionStyle || "none"}
      bannerTitle={profile?.bannerTitle || ""}
      bannerSubtitle={profile?.bannerSubtitle || ""}
      city={profile?.city}
      state={profile?.state}
    />
  );
}
