import { handleApiError } from '@/lib/apiError';
import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getCurrentMerchant } from "@/lib/auth";
import { validateImageInput } from "@/lib/imageValidation";
import { uploadImageDataUrlToCloudinary } from "@/lib/cloudinary";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { products } = body;

    if (!Array.isArray(products) || products.length === 0) {
      return NextResponse.json(
        { success: false, error: "Please provide an array of products to import." },
        { status: 400 }
      );
    }

    if (products.length > 500) {
      return NextResponse.json(
        { success: false, error: "Maximum 500 products allowed per batch import." },
        { status: 400 }
      );
    }

    const createdList: any[] = [];
    const errors: { row: number; name: string; error: string }[] = [];

    // Process all products
    for (let i = 0; i < products.length; i++) {
      const p = products[i];
      const rowNum = i + 1;

      const name = (p.name || "").trim();
      if (!name) {
        errors.push({ row: rowNum, name: "Unknown", error: "Product name is required." });
        continue;
      }

      const priceVal = parseFloat(String(p.priceNaira || p.price || 0));
      if (isNaN(priceVal) || priceVal <= 0) {
        errors.push({ row: rowNum, name, error: "Price must be a valid number greater than 0." });
        continue;
      }

      const priceKobo = BigInt(Math.round(priceVal * 100));

      let costKobo: bigint | null = null;
      if (p.costNaira !== undefined && p.costNaira !== null && p.costNaira !== "") {
        const costVal = parseFloat(String(p.costNaira));
        if (!isNaN(costVal) && costVal >= 0) {
          costKobo = BigInt(Math.round(costVal * 100));
        }
      }

      let stockOnHand = 0;
      const rawStockVal =
        p.stockQuantity !== undefined && p.stockQuantity !== null && p.stockQuantity !== ""
          ? p.stockQuantity
          : p.stockOnHand;
      if (rawStockVal !== undefined && rawStockVal !== null && rawStockVal !== "") {
        const sVal = parseInt(String(rawStockVal), 10);
        if (!isNaN(sVal) && sVal >= 0) {
          stockOnHand = sVal;
        }
      }

      const incomingVariants: Array<{
        title: string;
        options: Record<string, string>;
        priceKobo: bigint | null;
        stockOnHand: number;
        imageUrl: string | null;
      }> = [];

      if (Array.isArray(p.variants) && p.variants.length > 0) {
        for (const v of p.variants) {
          const color = typeof v?.color === "string" ? v.color.trim() : "";
          const size = typeof v?.size === "string" ? v.size.trim() : "";
          const options: Record<string, string> =
            v?.options && typeof v.options === "object"
              ? v.options
              : {
                  ...(color ? { Colour: color } : {}),
                  ...(size ? { Size: size } : {}),
                };
          const title =
            (typeof v?.title === "string" && v.title.trim()) ||
            [color, size].filter(Boolean).join(" / ") ||
            Object.values(options).filter(Boolean).join(" / ") ||
            "Standard";

          const vPriceNum =
            v?.priceNaira !== undefined && v?.priceNaira !== null && v?.priceNaira !== ""
              ? parseFloat(String(v.priceNaira))
              : NaN;
          const vPriceKobo =
            Number.isFinite(vPriceNum) && vPriceNum > 0
              ? BigInt(Math.round(vPriceNum * 100))
              : null;

          const vStockNum = parseInt(String(v?.stockOnHand ?? 0), 10);
          const vStock = Number.isFinite(vStockNum) && vStockNum >= 0 ? vStockNum : 0;

          let vImageUrl: string | null = null;
          if (v?.imageUrl) {
            const vImgCheck = validateImageInput(v.imageUrl, `Row ${rowNum} variant image`);
            if (!vImgCheck.ok) {
              return NextResponse.json(
                { success: false, error: vImgCheck.error },
                { status: vImgCheck.status }
              );
            }
            vImageUrl = await uploadImageDataUrlToCloudinary(vImgCheck.value, "variants");
          }

          incomingVariants.push({
            title,
            options,
            priceKobo: vPriceKobo,
            stockOnHand: vStock,
            imageUrl: vImageUrl,
          });
        }
        stockOnHand = incomingVariants.reduce((sum, v) => sum + v.stockOnHand, 0);
      }

      const category = p.category ? String(p.category).trim() : null;
      const description = p.description ? String(p.description).trim() : null;
      const sku = p.sku ? String(p.sku).trim() : `SKU-${Date.now().toString().slice(-6)}-${i}`;

      const baseSlug =
        name
          .toLowerCase()
          .replace(/[^a-z0-9\s-]/g, "")
          .replace(/\s+/g, "-")
          .replace(/-+/g, "-") || "product";

      const uniqueSlug = `${baseSlug}-${Date.now().toString().slice(-4)}-${i}`;

      // Handle image URLs (supports http(s) URLs and validated data:image/* URLs)
      let parsedImages: { url: string; position: number }[] = [];
      const rawImageCandidates: unknown[] = Array.isArray(p.imageUrls)
        ? p.imageUrls
        : typeof p.imageUrls === "string" && p.imageUrls.trim()
        ? p.imageUrls.trim().startsWith("data:")
          ? [p.imageUrls.trim()]
          : p.imageUrls.split(",").map((u: string) => u.trim())
        : p.photoUrl
        ? [p.photoUrl]
        : [];

      for (const candidate of rawImageCandidates) {
        if (candidate === null || candidate === undefined || candidate === "") continue;
        const imgCheck = validateImageInput(candidate, `Row ${rowNum} image`);
        if (!imgCheck.ok) {
          return NextResponse.json(
            { success: false, error: imgCheck.error },
            { status: imgCheck.status }
          );
        }
        if (imgCheck.value) {
          const uploadedUrl = await uploadImageDataUrlToCloudinary(imgCheck.value, "products");
          if (uploadedUrl) {
            parsedImages.push({ url: uploadedUrl, position: parsedImages.length });
          }
        }
      }

      try {
        const created = await prisma.product.create({
          data: {
            merchantId: merchant.id,
            name,
            slug: uniqueSlug,
            description,
            sku,
            category,
            priceKobo,
            costKobo,
            trackStock: true,
            stockOnHand,
            status: "ACTIVE",
            images:
              parsedImages.length > 0
                ? {
                    create: parsedImages,
                  }
                : undefined,
            variants:
              incomingVariants.length > 0
                ? {
                    create: incomingVariants.map((v) => ({
                      title: v.title,
                      options: v.options,
                      priceKobo: v.priceKobo,
                      stockOnHand: v.stockOnHand,
                      imageUrl: v.imageUrl,
                    })),
                  }
                : undefined,
          },
          include: {
            images: { orderBy: { position: "asc" } },
            variants: { orderBy: { createdAt: "asc" } },
          },
        });

        // Create initial stock audit if stock > 0
        if (stockOnHand > 0) {
          await prisma.stockAudit.create({
            data: {
              productId: created.id,
              changeQty: stockOnHand,
              beforeAvailable: 0,
              afterAvailable: stockOnHand,
              beforeOnHand: 0,
              afterOnHand: stockOnHand,
              reason: "INITIAL_STOCK",
              note: "Bulk product import",
              actor: "Merchant",
            },
          }).catch(() => {});
        }

        createdList.push({
          ...created,
          priceKobo: created.priceKobo.toString(),
          costKobo: created.costKobo ? created.costKobo.toString() : null,
        });
      } catch (itemErr: unknown) {
        console.error(`Bulk product row ${rowNum} error:`, itemErr);
        try {
          Sentry.captureException(itemErr, { tags: { apiContext: "Bulk product create" } });
        } catch {
          // Ignore telemetry error
        }
        errors.push({
          row: rowNum,
          name,
          error: "Failed to create product in database",
        });
      }
    }

    return NextResponse.json({
      success: true,
      importedCount: createdList.length,
      failedCount: errors.length,
      createdProducts: createdList,
      errors,
    });
  } catch (error: any) {
    return handleApiError(error, "Bulk product upload failed:", "Failed to process bulk upload.", { success: false });
  }
}
