import { handleApiError } from '@/lib/apiError';
import { NextRequest, NextResponse } from "next/server";
import { getCurrentMerchant } from "@/lib/auth";
import { validateImageInput } from "@/lib/imageValidation";
import { uploadImageDataUrlToCloudinary } from "@/lib/cloudinary";
import { prisma } from "@/lib/prisma";
import { getOwnedProduct } from "@/lib/owned";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const product = await getOwnedProduct(merchant.id, id);

  if (!product) {
    return NextResponse.json({ success: false, error: "Product not found" }, { status: 404 });
  }

  try {
    const body = await req.json();

    if (body.action === "archive") {
      const updated = await prisma.product.update({
        where: { id },
        data: { status: "ARCHIVED" },
        include: { images: { orderBy: { position: "asc" } } },
      });
      return NextResponse.json({
        success: true,
        product: {
          ...updated,
          priceKobo: updated.priceKobo.toString(),
          costKobo: updated.costKobo ? updated.costKobo.toString() : null,
        },
      });
    }

    if (body.action === "adjust") {
      const delta = parseInt(body.delta, 10);
      if (isNaN(delta) || delta === 0) {
        return NextResponse.json(
          { success: false, error: "Please provide a non-zero adjustment delta." },
          { status: 400 }
        );
      }

      const beforeOnHand = product.stockOnHand;
      const beforeReserved = product.stockReserved;
      const beforeAvailable = Math.max(0, beforeOnHand - beforeReserved);
      const newOnHand = beforeOnHand + delta;

      if (newOnHand < beforeReserved) {
        return NextResponse.json(
          { success: false, error: "Stock cannot be reduced below currently reserved units." },
          { status: 400 }
        );
      }

      const afterAvailable = Math.max(0, newOnHand - beforeReserved);

      let auditReason: "MANUAL_RESTOCK" | "MANUAL_CORRECTION" = delta > 0 ? "MANUAL_RESTOCK" : "MANUAL_CORRECTION";
      if (body.reasonCode === "RETURN") auditReason = "MANUAL_RESTOCK";

      const [updated] = await prisma.$transaction([
        prisma.product.update({
          where: { id },
          data: { stockOnHand: newOnHand },
          include: {
            images: { orderBy: { position: "asc" } },
            variants: { orderBy: { createdAt: "asc" } },
          },
        }),
        prisma.stockAudit.create({
          data: {
            productId: id,
            changeQty: delta,
            beforeAvailable,
            afterAvailable,
            beforeOnHand,
            afterOnHand: newOnHand,
            beforeReserved,
            afterReserved: beforeReserved,
            reason: auditReason,
            referenceId: body.referenceId || "Merchant manual adjustment",
            note: body.note || (delta > 0 ? "Restock" : "Damaged / Correction"),
            actor: body.actor || "Merchant adjustment",
          },
        }),
      ]);

      return NextResponse.json({
        success: true,
        product: {
          ...updated,
          priceKobo: updated.priceKobo.toString(),
          costKobo: updated.costKobo ? updated.costKobo.toString() : null,
          variants: updated.variants.map((v) => ({
            ...v,
            priceKobo: v.priceKobo ? v.priceKobo.toString() : null,
            costKobo: v.costKobo ? v.costKobo.toString() : null,
          })),
        },
      });
    }

    // General update
    const updateData: Record<string, unknown> = {};
    if (body.name !== undefined) updateData.name = body.name;
    if (body.status !== undefined) updateData.status = body.status;
    if (body.sku !== undefined) updateData.sku = body.sku;
    if (body.category !== undefined) updateData.category = body.category;
    if (body.description !== undefined) updateData.description = body.description;
    if (body.trackStock !== undefined) updateData.trackStock = Boolean(body.trackStock);
    if (body.isOutOfStockManual !== undefined) updateData.isOutOfStockManual = Boolean(body.isOutOfStockManual);
    if (body.isPreorder !== undefined) updateData.isPreorder = Boolean(body.isPreorder);
    if (body.preorderNote !== undefined) updateData.preorderNote = body.preorderNote ? String(body.preorderNote).trim() : null;
    if (body.lowStockThreshold !== undefined) {
      updateData.lowStockThreshold = body.lowStockThreshold === null ? null : parseInt(body.lowStockThreshold, 10);
    }
    if (body.priceNaira !== undefined) {
      const parsed = parseFloat(body.priceNaira);
      if (!isNaN(parsed) && parsed > 0) {
        updateData.priceKobo = BigInt(Math.round(parsed * 100));
      }
    }
    if (body.costPriceNaira !== undefined) {
      if (body.costPriceNaira === null || body.costPriceNaira === "") {
        updateData.costKobo = null;
      } else {
        const parsedCost = parseFloat(body.costPriceNaira);
        if (!isNaN(parsedCost) && parsedCost >= 0) {
          updateData.costKobo = BigInt(Math.round(parsedCost * 100));
        }
      }
    }

    let validatedImages: string[] | undefined;
    if (Array.isArray(body.images)) {
      validatedImages = [];
      for (let i = 0; i < body.images.length; i++) {
        const check = validateImageInput(body.images[i], `Product image ${i + 1}`);
        if (!check.ok) {
          return NextResponse.json({ success: false, error: check.error }, { status: check.status });
        }
        if (check.value) {
          const uploadedUrl = await uploadImageDataUrlToCloudinary(check.value, "products");
          if (uploadedUrl) validatedImages.push(uploadedUrl);
        }
      }
    }

    let validatedPhotoUrl: string | null | undefined;
    if (body.photoUrl !== undefined && !Array.isArray(body.images)) {
      const check = validateImageInput(body.photoUrl, "Product image");
      if (!check.ok) {
        return NextResponse.json({ success: false, error: check.error }, { status: check.status });
      }
      validatedPhotoUrl = check.value
        ? await uploadImageDataUrlToCloudinary(check.value, "products")
        : check.value;
    }

    const uploadedVariantImageUrls: (string | null)[] = [];
    if (Array.isArray(body.variants)) {
      for (const v of body.variants) {
        const check = validateImageInput(v?.imageUrl, "Variant image");
        if (!check.ok) {
          return NextResponse.json({ success: false, error: check.error }, { status: check.status });
        }
        uploadedVariantImageUrls.push(
          check.value ? await uploadImageDataUrlToCloudinary(check.value, "variants") : null
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      // Photo update if provided (supports full array of images or single photoUrl)
      if (validatedImages !== undefined) {
        await tx.productImage.deleteMany({ where: { productId: id } });
        if (validatedImages.length > 0) {
          await tx.productImage.createMany({
            data: validatedImages.map((url, index) => ({
              productId: id,
              url,
              position: index,
            })),
          });
        }
      } else if (validatedPhotoUrl) {
        await tx.productImage.deleteMany({ where: { productId: id } });
        await tx.productImage.create({
          data: {
            productId: id,
            url: validatedPhotoUrl,
            position: 0,
          },
        });
      }

      // Variants update if provided
      if (body.variants !== undefined) {
        const incomingVariants = Array.isArray(body.variants) ? body.variants : [];
        const existingVariants = await tx.productVariant.findMany({
          where: { productId: id },
          select: { id: true, title: true, stockReserved: true },
        });
        const matchedIds = new Set<string>();

        for (let vIdx = 0; vIdx < incomingVariants.length; vIdx++) {
          const v = incomingVariants[vIdx] as any;
          const variantImgUrl = uploadedVariantImageUrls[vIdx] ?? (v.imageUrl || null);
          const title = String(v.title || "").trim() || "Default";
          const vp = v.priceNaira ? parseFloat(v.priceNaira) : NaN;
          const vc = v.costNaira ? parseFloat(v.costNaira) : NaN;
          const rawStock = typeof v.stockOnHand === "number" ? v.stockOnHand : parseInt(v.stockOnHand, 10);
          const parsedStock = Number.isFinite(rawStock) && rawStock >= 0 ? Math.floor(rawStock) : 0;
          const priceKobo =
            Number.isFinite(vp) && vp >= 0
              ? BigInt(Math.round(vp * 100))
              : v.priceKobo
              ? BigInt(v.priceKobo)
              : null;
          const costKobo =
            Number.isFinite(vc) && vc >= 0
              ? BigInt(Math.round(vc * 100))
              : v.costKobo
              ? BigInt(v.costKobo)
              : null;

          const matched =
            (typeof v.id === "string"
              ? existingVariants.find((ev) => ev.id === v.id && !matchedIds.has(ev.id))
              : undefined) ??
            existingVariants.find(
              (ev) => ev.title.toLowerCase() === title.toLowerCase() && !matchedIds.has(ev.id)
            );

          if (matched) {
            matchedIds.add(matched.id);
            await tx.productVariant.update({
              where: { id: matched.id },
              data: {
                title,
                sku: v.sku ? String(v.sku).trim() : null,
                priceKobo,
                costKobo,
                stockOnHand: parsedStock,
                imageUrl: variantImgUrl,
                options: v.options || {},
              },
            });
          } else {
            await tx.productVariant.create({
              data: {
                productId: id,
                title,
                sku: v.sku ? String(v.sku).trim() : null,
                priceKobo,
                costKobo,
                stockOnHand: parsedStock,
                stockReserved: 0,
                imageUrl: variantImgUrl,
                options: v.options || {},
              },
            });
          }
        }

        const removableIds = existingVariants
          .filter((ev) => !matchedIds.has(ev.id) && ev.stockReserved === 0)
          .map((ev) => ev.id);
        if (removableIds.length > 0) {
          await tx.productVariant.deleteMany({
            where: { id: { in: removableIds } },
          });
        }

        if (incomingVariants.length > 0) {
          const totalStock = incomingVariants.reduce((sum: number, v: any) => {
            const qty = typeof v.stockOnHand === "number" ? v.stockOnHand : parseInt(v.stockOnHand, 10);
            return sum + (Number.isFinite(qty) && qty >= 0 ? Math.floor(qty) : 0);
          }, 0);
          updateData.stockOnHand = totalStock;
        }

      }

      return tx.product.update({
        where: { id },
        data: updateData,
        include: {
          images: { orderBy: { position: "asc" } },
          variants: { orderBy: { createdAt: "asc" } },
        },
      });
    });

    return NextResponse.json({
      success: true,
      product: {
        ...updated,
        priceKobo: updated.priceKobo.toString(),
        costKobo: updated.costKobo ? updated.costKobo.toString() : null,
        variants: updated.variants.map((v) => ({
          ...v,
          priceKobo: v.priceKobo ? v.priceKobo.toString() : null,
          costKobo: v.costKobo ? v.costKobo.toString() : null,
        })),
      },
    });
  } catch (error: unknown) {
    return handleApiError(error, "Error updating product:", "Failed to update product.", { success: false });
  }
}
