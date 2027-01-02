import { handleApiError } from '@/lib/apiError';
import { NextRequest, NextResponse } from "next/server";
import { getCurrentMerchant } from "@/lib/auth";
import { validateImageInput } from "@/lib/imageValidation";
import { uploadImageDataUrlToCloudinary } from "@/lib/cloudinary";
import { prisma } from "@/lib/prisma";
import { RESERVED_SLUGS } from "@/lib/reservedSlugs";
import { validateAndNormalizeCustomerPhone } from "@/lib/phone";
import { normalizeBannerMotionStyle } from "@/lib/bannerMotion";

const TEMPLATE_IDS = ["default", "fashion", "food", "electronics"] as const;
type TemplateId = (typeof TEMPLATE_IDS)[number];

function isTemplateId(value: unknown): value is TemplateId {
  return typeof value === "string" && (TEMPLATE_IDS as readonly string[]).includes(value);
}

function normalizeSocialHandle(raw: unknown, platform: "instagram" | "tiktok" | "twitter"): string | null {
  if (typeof raw !== "string") return null;
  let val = raw.trim();
  if (!val) return null;
  if (platform === "instagram") {
    val = val.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "");
  } else if (platform === "tiktok") {
    val = val.replace(/^https?:\/\/(www\.)?tiktok\.com\/@?/i, "");
  } else {
    val = val.replace(/^https?:\/\/(www\.)?(twitter|x)\.com\//i, "");
  }
  val = val.replace(/^@+/, "").replace(/[/?#].*$/, "").trim();
  return val || null;
}

export async function GET() {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({
    success: true,
    email: merchant.email,
    authProvider: merchant.passwordHash ? "email" : "google",
    profile: merchant.businessProfile,
    payout: merchant.payoutAccount
      ? {
          bankName: merchant.payoutAccount.bankName,
          bankCode: merchant.payoutAccount.bankCode,
          accountNumber: `••••••${merchant.payoutAccount.accountNumber.slice(-4)}`,
          accountName: merchant.payoutAccount.accountName,
          isVerified: merchant.payoutAccount.isVerified,
          updatedAt: merchant.payoutAccount.updatedAt,
        }
      : null,
  });
}

export async function POST(req: NextRequest) {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const {
      businessName,
      slug: rawSlug,
      description,
      logoUrl,
      whatsappNumber,
      secondaryPhone,
      publicEmail,
      instagram,
      tiktok,
      twitter,
      city,
      state,
      address,
      returnPolicy,
      announcementText,
      showOpenStatus,
      dispatchNote,
      brandColor,
      bannerImageUrl,
      bannerImages,
      bannerOverlayEnabled,
      bannerMotionStyle,
      bannerTitle,
      bannerSubtitle,
      templateId,
    } = body;

    if (templateId !== undefined && !isTemplateId(templateId)) {
      return NextResponse.json(
        { success: false, error: "Choose a valid storefront template." },
        { status: 400 }
      );
    }

    let normalizedWhatsapp: string | undefined;
    if (whatsappNumber !== undefined && String(whatsappNumber).trim()) {
      const check = validateAndNormalizeCustomerPhone(String(whatsappNumber));
      if (!check.isValid) {
        return NextResponse.json(
          { success: false, error: check.error || "Please enter a valid WhatsApp number." },
          { status: 400 }
        );
      }
      normalizedWhatsapp = check.normalized;
    }

    let normalizedSecondary: string | null | undefined;
    if (secondaryPhone !== undefined) {
      if (!String(secondaryPhone || "").trim()) {
        normalizedSecondary = null;
      } else {
        const secCheck = validateAndNormalizeCustomerPhone(String(secondaryPhone));
        if (!secCheck.isValid) {
          return NextResponse.json(
            { success: false, error: secCheck.error || "Please enter a valid secondary phone number." },
            { status: 400 }
          );
        }
        normalizedSecondary = secCheck.normalized;
      }
    }

    const logoCheck = validateImageInput(logoUrl, "Store logo");
    if (!logoCheck.ok) {
      return NextResponse.json(
        { success: false, error: logoCheck.error },
        { status: logoCheck.status }
      );
    }

    const bannerCheck = validateImageInput(bannerImageUrl, "Store banner");
    if (!bannerCheck.ok) {
      return NextResponse.json(
        { success: false, error: bannerCheck.error },
        { status: bannerCheck.status }
      );
    }

    const uploadedLogoUrl =
      logoUrl !== undefined && logoCheck.value
        ? await uploadImageDataUrlToCloudinary(logoCheck.value, "logos")
        : logoCheck.value;

    const uploadedBannerUrl =
      bannerImageUrl !== undefined && bannerCheck.value
        ? await uploadImageDataUrlToCloudinary(bannerCheck.value, "banners")
        : bannerCheck.value;

    let uploadedBannerImages: string[] | undefined;
    if (Array.isArray(bannerImages)) {
      uploadedBannerImages = [];
      for (let i = 0; i < Math.min(bannerImages.length, 5); i++) {
        const raw = bannerImages[i];
        if (!raw || typeof raw !== "string") continue;
        const check = validateImageInput(raw, `Banner photo ${i + 1}`);
        if (!check.ok) {
          return NextResponse.json(
            { success: false, error: check.error },
            { status: check.status }
          );
        }
        if (check.value) {
          const uploaded = await uploadImageDataUrlToCloudinary(check.value, "banners");
          if (uploaded) uploadedBannerImages.push(uploaded);
        }
      }
    }

    const effectivePrimaryBanner =
      uploadedBannerImages !== undefined
        ? uploadedBannerImages[0] || null
        : uploadedBannerUrl;

    const normalizedMotionStyle =
      bannerMotionStyle !== undefined
        ? normalizeBannerMotionStyle(bannerMotionStyle)
        : undefined;

    const normalizedBannerTitle =
      bannerTitle !== undefined
        ? typeof bannerTitle === "string"
          ? bannerTitle.trim().slice(0, 100) || null
          : null
        : undefined;

    const normalizedBannerSubtitle =
      bannerSubtitle !== undefined
        ? typeof bannerSubtitle === "string"
          ? bannerSubtitle.trim().slice(0, 100) || null
          : null
        : undefined;

    let normalizedBrandColor: string | null | undefined;
    if (brandColor !== undefined) {
      const trimmedColor = typeof brandColor === "string" ? brandColor.trim() : "";
      if (!trimmedColor) {
        normalizedBrandColor = null;
      } else if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmedColor)) {
        normalizedBrandColor = trimmedColor.toUpperCase();
      } else {
        return NextResponse.json(
          { success: false, error: "Brand color must be a valid hex code (e.g. #111827)." },
          { status: 400 }
        );
      }
    }

    let validatedSlug: string | undefined;
    if (rawSlug !== undefined) {
      const cleanSlug = String(rawSlug)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9-]/g, "")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");
      if (cleanSlug.length < 3 || cleanSlug.length > 30) {
        return NextResponse.json(
          { success: false, error: "Store link must be between 3 and 30 characters." },
          { status: 400 }
        );
      }
      const reserved = new Set([
        "admin", "api", "app", "auth", "billing", "checkout", "dashboard",
        "help", "login", "ondar", "pay", "payment", "register", "root",
        "settings", "signup", "status", "support", "terms", "privacy", "www",
      ]);
      if (RESERVED_SLUGS.has(cleanSlug)) {
        return NextResponse.json(
          { success: false, error: "This store link is reserved." },
          { status: 400 }
        );
      }
      if (cleanSlug !== merchant.businessProfile?.slug) {
        const taken = await prisma.businessProfile.findFirst({
          where: { slug: cleanSlug, merchantId: { not: merchant.id } },
          select: { id: true },
        });
        if (taken) {
          return NextResponse.json(
            { success: false, error: "That store link is already taken." },
            { status: 409 }
          );
        }
      }
      validatedSlug = cleanSlug;
    }

    const updatedProfile = await prisma.businessProfile.upsert({
      where: { merchantId: merchant.id },
      update: {
        ...(businessName !== undefined ? { businessName: businessName?.trim() || undefined } : {}),
        ...(validatedSlug !== undefined ? { slug: validatedSlug } : {}),
        ...(description !== undefined ? { description: description?.trim() || null } : {}),
        ...(logoUrl !== undefined ? { logoUrl: uploadedLogoUrl } : {}),
        ...(normalizedWhatsapp !== undefined ? { whatsappNumber: normalizedWhatsapp } : {}),
        ...(normalizedSecondary !== undefined ? { secondaryPhone: normalizedSecondary } : {}),
        ...(publicEmail !== undefined ? { publicEmail: publicEmail?.trim() || null } : {}),
        ...(instagram !== undefined ? { instagram: normalizeSocialHandle(instagram, "instagram") } : {}),
        ...(tiktok !== undefined ? { tiktok: normalizeSocialHandle(tiktok, "tiktok") } : {}),
        ...(twitter !== undefined ? { twitter: normalizeSocialHandle(twitter, "twitter") } : {}),
        ...(city !== undefined ? { city: city?.trim() || undefined } : {}),
        ...(state !== undefined ? { state: state?.trim() || undefined } : {}),
        ...(address !== undefined ? { address: address?.trim() || null } : {}),
        ...(returnPolicy !== undefined ? { returnPolicy: returnPolicy?.trim() || undefined } : {}),
        ...(announcementText !== undefined ? { announcementText: announcementText?.trim() || null } : {}),
        ...(typeof showOpenStatus === "boolean" ? { showOpenStatus } : {}),
        ...(dispatchNote !== undefined ? { dispatchNote: dispatchNote?.trim() || null } : {}),
        ...(normalizedBrandColor !== undefined ? { brandColor: normalizedBrandColor } : {}),
        ...(effectivePrimaryBanner !== undefined ? { bannerImageUrl: effectivePrimaryBanner } : {}),
        ...(uploadedBannerImages !== undefined ? { bannerImages: uploadedBannerImages } : {}),
        ...(typeof bannerOverlayEnabled === "boolean" ? { bannerOverlayEnabled } : {}),
        ...(normalizedMotionStyle !== undefined ? { bannerMotionStyle: normalizedMotionStyle } : {}),
        ...(normalizedBannerTitle !== undefined ? { bannerTitle: normalizedBannerTitle } : {}),
        ...(normalizedBannerSubtitle !== undefined ? { bannerSubtitle: normalizedBannerSubtitle } : {}),
        ...(templateId !== undefined ? { templateId } : {}),
      },
      create: {
        merchantId: merchant.id,
        businessName: businessName?.trim() || "Ada's Edit",
        slug:
          (businessName || "shop")
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9-]/g, "") || `shop-${Date.now()}`,
        description: description?.trim() || null,
        logoUrl: uploadedLogoUrl || null,
        whatsappNumber: whatsappNumber?.trim() || "",
        secondaryPhone: secondaryPhone?.trim() || null,
        publicEmail: publicEmail?.trim() || null,
        instagram: instagram?.trim() || null,
        tiktok: tiktok?.trim() || null,
        twitter: twitter?.trim() || null,
        city: city?.trim() || "Ikeja",
        state: state?.trim() || "Lagos",
        address: address?.trim() || null,
        returnPolicy: returnPolicy?.trim() || undefined,
        ...(normalizedBrandColor !== undefined ? { brandColor: normalizedBrandColor } : {}),
        ...(effectivePrimaryBanner !== undefined ? { bannerImageUrl: effectivePrimaryBanner } : {}),
        ...(uploadedBannerImages !== undefined ? { bannerImages: uploadedBannerImages } : {}),
        ...(typeof bannerOverlayEnabled === "boolean" ? { bannerOverlayEnabled } : {}),
        ...(normalizedMotionStyle !== undefined ? { bannerMotionStyle: normalizedMotionStyle } : {}),
        ...(normalizedBannerTitle !== undefined ? { bannerTitle: normalizedBannerTitle } : {}),
        ...(normalizedBannerSubtitle !== undefined ? { bannerSubtitle: normalizedBannerSubtitle } : {}),
        ...(templateId !== undefined ? { templateId } : {}),
      },
    });

    return NextResponse.json({ success: true, profile: updatedProfile });
  } catch (error: unknown) {
    return handleApiError(error, "Profile settings update error:", "Failed to update profile settings.", { success: false });
  }
}

/** Changes storefront presentation only; commerce data stays untouched. */
export async function PATCH(req: NextRequest) {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { templateId } = await req.json();
    if (!isTemplateId(templateId)) {
      return NextResponse.json(
        { success: false, error: "Choose a valid storefront template." },
        { status: 400 }
      );
    }

    const profile = await prisma.businessProfile.update({
      where: { merchantId: merchant.id },
      data: { templateId },
      select: { templateId: true, slug: true },
    });

    return NextResponse.json({ success: true, profile });
  } catch (error: unknown) {
    return handleApiError(error, "Template update error:", "Could not update the storefront template.", { success: false });
  }
}
