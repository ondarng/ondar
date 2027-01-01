import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/adminAuth";
import { prisma } from "@/lib/prisma";
import { uploadImageDataUrlToCloudinary } from "@/lib/cloudinary";
import { handleApiError } from "@/lib/apiError";

async function countRemainingBase64Images() {
  const [productImages, variantImages, profileLogos, profileBanners] = await Promise.all([
    prisma.productImage.count({ where: { url: { startsWith: "data:image/" } } }),
    prisma.productVariant.count({ where: { imageUrl: { startsWith: "data:image/" } } }),
    prisma.businessProfile.count({ where: { logoUrl: { startsWith: "data:image/" } } }),
    prisma.businessProfile.count({ where: { bannerImageUrl: { startsWith: "data:image/" } } }),
  ]);

  return {
    productImages,
    variantImages,
    profileLogos,
    profileBanners,
    total: productImages + variantImages + profileLogos + profileBanners,
  };
}

export async function GET() {
  try {
    const isAuth = await isAdminAuthenticated();
    if (!isAuth) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    const remaining = await countRemainingBase64Images();
    return NextResponse.json({ success: true, remaining });
  } catch (error) {
    return handleApiError(error, "GET /api/admin/migrate-cloudinary error:");
  }
}

export async function POST() {
  try {
    const isAuth = await isAdminAuthenticated();
    if (!isAuth) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (
      !process.env.CLOUDINARY_CLOUD_NAME?.trim() ||
      !process.env.CLOUDINARY_API_KEY?.trim() ||
      !process.env.CLOUDINARY_API_SECRET?.trim()
    ) {
      return NextResponse.json(
        { success: false, error: "Cloudinary environment variables are missing on the server." },
        { status: 400 }
      );
    }

    const BATCH_LIMIT = 15;
    let migrated = 0;
    let failed = 0;
    let lastError: string | null = null;

    // 1. ProductImage batch
    const productImages = await prisma.productImage.findMany({
      where: { url: { startsWith: "data:image/" } },
      select: { id: true, url: true },
      take: BATCH_LIMIT,
    });

    for (const img of productImages) {
      try {
        const uploaded = await uploadImageDataUrlToCloudinary(img.url, "products");
        if (uploaded && uploaded.startsWith("https://")) {
          await prisma.productImage.update({ where: { id: img.id }, data: { url: uploaded } });
          migrated++;
        } else {
          failed++;
          lastError = "Product upload returned non-HTTPS URL";
        }
      } catch (err: unknown) {
        failed++;
        lastError = err instanceof Error ? err.message : String(err);
      }
    }

    // 2. ProductVariant batch (if room in batch)
    const slotsLeftAfterProducts = Math.max(0, BATCH_LIMIT - productImages.length);
    if (slotsLeftAfterProducts > 0) {
      const variants = await prisma.productVariant.findMany({
        where: { imageUrl: { startsWith: "data:image/" } },
        select: { id: true, imageUrl: true },
        take: slotsLeftAfterProducts,
      });

      for (const v of variants) {
        try {
          const uploaded = await uploadImageDataUrlToCloudinary(v.imageUrl, "variants");
          if (uploaded && uploaded.startsWith("https://")) {
            await prisma.productVariant.update({ where: { id: v.id }, data: { imageUrl: uploaded } });
            migrated++;
          } else {
            failed++;
            lastError = "Variant upload returned non-HTTPS URL";
          }
        } catch (err: unknown) {
          failed++;
          lastError = err instanceof Error ? err.message : String(err);
        }
      }
    }

    // 3. BusinessProfile logos & banners
    const profiles = await prisma.businessProfile.findMany({
      where: {
        OR: [
          { logoUrl: { startsWith: "data:image/" } },
          { bannerImageUrl: { startsWith: "data:image/" } },
        ],
      },
      select: { id: true, logoUrl: true, bannerImageUrl: true },
      take: 5,
    });

    for (const p of profiles) {
      const data: { logoUrl?: string; bannerImageUrl?: string } = {};
      if (p.logoUrl?.startsWith("data:image/")) {
        try {
          const uploaded = await uploadImageDataUrlToCloudinary(p.logoUrl, "logos");
          if (uploaded && uploaded.startsWith("https://")) {
            data.logoUrl = uploaded;
            migrated++;
          } else {
            failed++;
            lastError = "Logo upload returned non-HTTPS URL";
          }
        } catch (err: unknown) {
          failed++;
          lastError = err instanceof Error ? err.message : String(err);
        }
      }
      if (p.bannerImageUrl?.startsWith("data:image/")) {
        try {
          const uploaded = await uploadImageDataUrlToCloudinary(p.bannerImageUrl, "banners");
          if (uploaded && uploaded.startsWith("https://")) {
            data.bannerImageUrl = uploaded;
            migrated++;
          } else {
            failed++;
            lastError = "Banner upload returned non-HTTPS URL";
          }
        } catch (err: unknown) {
          failed++;
          lastError = err instanceof Error ? err.message : String(err);
        }
      }
      if (Object.keys(data).length > 0) {
        await prisma.businessProfile.update({ where: { id: p.id }, data });
      }
    }

    const remaining = await countRemainingBase64Images();
    return NextResponse.json({ success: true, migrated, failed, lastError, remaining });
  } catch (error) {
    return handleApiError(error, "POST /api/admin/migrate-cloudinary error:");
  }
}
