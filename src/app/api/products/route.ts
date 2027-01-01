import { NextRequest, NextResponse } from "next/server";
import { getCurrentMerchant } from "@/lib/auth";
import { validateImageInput } from "@/lib/imageValidation";
import { uploadImageDataUrlToCloudinary } from "@/lib/cloudinary";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/apiError";

export async function GET() {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const products = await prisma.product.findMany({
    where: { merchantId: merchant.id },
    include: {
      images: { orderBy: { position: "asc" } },
      variants: { orderBy: { createdAt: "asc" } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    success: true,
    products: products.map((p) => ({
      ...p,
      priceKobo: p.priceKobo.toString(),
      costKobo: p.costKobo ? p.costKobo.toString() : null,
      sku: p.sku,
      category: p.category,
      lowStockThreshold: p.lowStockThreshold,
      variants: p.variants.map((v) => ({
        ...v,
        priceKobo: v.priceKobo ? v.priceKobo.toString() : null,
        costKobo: v.costKobo ? v.costKobo.toString() : null,
      })),
    })),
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
      name,
      priceNaira,
      stockQuantity,
      photoUrl,
      description,
      costPriceNaira,
      category,
      sku,
      lowStockThreshold,
      status,
      trackStock,
      isPreorder,
      preorderNote,
      extraImages,
      variants,
    } = body;

    const productStatus = status === "DRAFT" ? "DRAFT" : "ACTIVE";
    const resolvedName = typeof name === "string" ? name.trim() : "";

    if (!resolvedName) {
      return NextResponse.json(
        { success: false, error: "Product name is required." },
        { status: 400 }
      );
    }

    const parsedPrice = priceNaira !== undefined && priceNaira !== null && priceNaira !== ""
      ? parseFloat(priceNaira)
      : productStatus === "DRAFT"
        ? 0
        : NaN;
    if (!Number.isFinite(parsedPrice) || (productStatus === "DRAFT" ? parsedPrice < 0 : parsedPrice <= 0)) {
      return NextResponse.json(
        { success: false, error: "Please enter a valid price." },
        { status: 400 }
      );
    }

    const isTracked = trackStock !== undefined ? Boolean(trackStock) : true;
    let parsedStock = 0;
    if (isTracked) {
      parsedStock = parseInt(stockQuantity, 10);
      if (isNaN(parsedStock) || parsedStock < 0) {
        return NextResponse.json(
          { success: false, error: "Please enter a valid stock quantity." },
          { status: 400 }
        );
      }
    }

    let costKobo: bigint | null = null;
    if (costPriceNaira !== undefined && costPriceNaira !== null && costPriceNaira !== "") {
      const parsedCost = parseFloat(costPriceNaira);
      if (!isNaN(parsedCost) && parsedCost >= 0) {
        costKobo = BigInt(Math.round(parsedCost * 100));
      }
    }

    let parsedThreshold: number | null = null;
    if (lowStockThreshold !== undefined && lowStockThreshold !== null && lowStockThreshold !== "") {
      const val = parseInt(lowStockThreshold, 10);
      if (!isNaN(val) && val >= 0) {
        parsedThreshold = val;
      }
    }

    const priceKobo = BigInt(Math.round(parsedPrice * 100));
    const baseSlug = resolvedName
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-") || "product";

    const uniqueSlug = `${baseSlug}-${Date.now().toString().slice(-4)}`;

    // Variants handling (validate variant imageUrls)
    const variantsToCreate: any[] = [];
    if (Array.isArray(variants)) {
      for (const v of variants) {
        const vImgCheck = validateImageInput(v?.imageUrl, "Variant image");
        if (!vImgCheck.ok) {
          return NextResponse.json(
            { success: false, error: vImgCheck.error },
            { status: vImgCheck.status }
          );
        }
        const vp = v.priceNaira !== undefined && v.priceNaira !== null && v.priceNaira !== "" ? parseFloat(v.priceNaira) : NaN;
        const vc = v.costNaira !== undefined && v.costNaira !== null && v.costNaira !== "" ? parseFloat(v.costNaira) : NaN;
        const rawStock = typeof v.stockOnHand === "number" ? v.stockOnHand : parseInt(v.stockOnHand, 10);
        variantsToCreate.push({
          title: String(v.title || "").trim() || "Default",
          sku: v.sku ? String(v.sku).trim() : null,
          priceKobo: Number.isFinite(vp) && vp >= 0 ? BigInt(Math.round(vp * 100)) : null,
          costKobo: Number.isFinite(vc) && vc >= 0 ? BigInt(Math.round(vc * 100)) : null,
          stockOnHand: Number.isFinite(rawStock) && rawStock >= 0 ? Math.floor(rawStock) : 0,
          imageUrl: await uploadImageDataUrlToCloudinary(vImgCheck.value, "variants"),
          options: v.options || {},
        });
      }
    }

    if (variantsToCreate.length > 0) {
      parsedStock = variantsToCreate.reduce((acc, item) => acc + (item.stockOnHand || 0), 0);
    }

    // Validate & combine product images
    const imagesToCreate: { url: string; position: number }[] = [];
    if (Array.isArray(body.images) && body.images.length > 0) {
      for (let idx = 0; idx < body.images.length; idx++) {
        const check = validateImageInput(body.images[idx], `Product image ${idx + 1}`);
        if (!check.ok) {
          return NextResponse.json({ success: false, error: check.error }, { status: check.status });
        }
        if (check.value) {
          const uploadedUrl = await uploadImageDataUrlToCloudinary(check.value, "products");
          if (uploadedUrl) {
            imagesToCreate.push({ url: uploadedUrl, position: imagesToCreate.length });
          }
        }
      }
    } else {
      if (photoUrl !== undefined && photoUrl !== null && photoUrl !== "") {
        const check = validateImageInput(photoUrl, "Product image");
        if (!check.ok) {
          return NextResponse.json({ success: false, error: check.error }, { status: check.status });
        }
        if (check.value) {
          const uploadedUrl = await uploadImageDataUrlToCloudinary(check.value, "products");
          if (uploadedUrl) {
            imagesToCreate.push({ url: uploadedUrl, position: 0 });
          }
        }
      }
      if (Array.isArray(extraImages)) {
        for (let idx = 0; idx < extraImages.length; idx++) {
          const check = validateImageInput(extraImages[idx], `Extra image ${idx + 1}`);
          if (!check.ok) {
            return NextResponse.json({ success: false, error: check.error }, { status: check.status });
          }
          if (check.value) {
            imagesToCreate.push({ url: check.value, position: imagesToCreate.length });
          }
        }
      }
    }

    const product = await prisma.product.create({
      data: {
        merchantId: merchant.id,
        name: resolvedName,
        slug: uniqueSlug,
        description: description?.trim() || null,
        sku: sku?.trim() || null,
        category: category?.trim() || null,
        priceKobo,
        costKobo,
        trackStock: isTracked,
        isPreorder: Boolean(isPreorder),
        preorderNote: preorderNote ? String(preorderNote).trim() : null,
        stockOnHand: parsedStock,
        lowStockThreshold: parsedThreshold,
        status: productStatus,
        images: imagesToCreate.length > 0
          ? {
              create: imagesToCreate,
            }
          : undefined,
        variants: variantsToCreate.length > 0
          ? {
              create: variantsToCreate,
            }
          : undefined,
      },
      include: {
        images: { orderBy: { position: "asc" } },
        variants: { orderBy: { createdAt: "asc" } },
      },
    });

    return NextResponse.json({
      success: true,
      product: {
        ...product,
        priceKobo: product.priceKobo.toString(),
        costKobo: product.costKobo ? product.costKobo.toString() : null,
        variants: product.variants.map((v) => ({
          ...v,
          priceKobo: v.priceKobo ? v.priceKobo.toString() : null,
          costKobo: v.costKobo ? v.costKobo.toString() : null,
        })),
      },
    });
  } catch (error: unknown) {
    return handleApiError(error, "Error creating product", "Failed to create product");
    if (false) console.error("Error creating product:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create product." },
      { status: 500 }
    );
  }
}
