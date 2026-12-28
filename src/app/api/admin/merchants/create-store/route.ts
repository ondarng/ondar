import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { handleApiError } from "@/lib/apiError";
import { isAdminAuthenticated } from "@/lib/adminAuth";
import { createStoreClaimToken } from "@/lib/claimToken";
import { validateAndNormalizeCustomerPhone, formatToWhatsappNumber, getWhatsappChatUrl } from "@/lib/phone";
import { validateImageInput } from "@/lib/imageValidation";
import { RESERVED_SLUGS } from "@/lib/reservedSlugs";
import { parseWhatsappProductList } from "@/lib/whatsappImport";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const isAuth = await isAdminAuthenticated();
    if (!isAuth) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const businessName = typeof body.businessName === "string" ? body.businessName.trim() : "";
    const rawSlug = typeof body.slug === "string" ? body.slug : businessName;
    const city = typeof body.city === "string" && body.city.trim() ? body.city.trim() : "Lagos";
    const state = typeof body.state === "string" && body.state.trim() ? body.state.trim() : "Lagos";
    const rawWhatsapp = typeof body.whatsappNumber === "string" ? body.whatsappNumber.trim() : "";
    const description = typeof body.description === "string" && body.description.trim() ? body.description.trim() : null;
    const brandColor =
      typeof body.brandColor === "string" && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(body.brandColor.trim())
        ? body.brandColor.trim().toUpperCase()
        : null;
    const productsText = typeof body.productsText === "string" ? body.productsText : "";
    const rawProductsArray = Array.isArray(body.products) ? body.products : null;

    if (!businessName) {
      return NextResponse.json({ success: false, error: "Business name is required." }, { status: 400 });
    }

    const cleanSlug = rawSlug
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

    if (cleanSlug.length < 3 || cleanSlug.length > 30) {
      return NextResponse.json(
        { success: false, error: "Store link must be between 3 and 30 characters." },
        { status: 400 }
      );
    }

    if (RESERVED_SLUGS.has(cleanSlug)) {
      return NextResponse.json({ success: false, error: "This store link is reserved." }, { status: 400 });
    }

    const phoneCheck = validateAndNormalizeCustomerPhone(rawWhatsapp);
    if (!phoneCheck.isValid || !phoneCheck.normalized) {
      return NextResponse.json(
        { success: false, error: phoneCheck.error || "Please enter a valid WhatsApp number." },
        { status: 400 }
      );
    }

    const slugTaken = await prisma.businessProfile.findFirst({
      where: { slug: { equals: cleanSlug, mode: "insensitive" } },
      select: { id: true },
    });
    if (slugTaken) {
      return NextResponse.json({ success: false, error: "That store link is already taken." }, { status: 409 });
    }

    const parsedProducts: Array<{
      name: string;
      priceNaira: number;
      stockOnHand: number;
      imageUrl: string | null;
    }> = [];

    if (rawProductsArray && rawProductsArray.length > 0) {
      for (const item of rawProductsArray.slice(0, 50)) {
        const name = typeof item?.name === "string" ? item.name.trim() : "";
        const priceNaira = Math.round(Number(item?.priceNaira || 0));
        const stockOnHand = Math.max(0, Math.round(Number(item?.stockOnHand ?? 10)));
        if (!name || !Number.isFinite(priceNaira) || priceNaira <= 0) {
          return NextResponse.json(
            { success: false, error: `Invalid product "${name || "Untitled"}": name and price > 0 required.` },
            { status: 400 }
          );
        }
        const imgCheck = validateImageInput(item?.imageUrl, `${name} image`);
        if (!imgCheck.ok) {
          return NextResponse.json({ success: false, error: imgCheck.error }, { status: imgCheck.status });
        }
        parsedProducts.push({
          name,
          priceNaira,
          stockOnHand,
          imageUrl: imgCheck.value,
        });
      }
    } else {
      for (const p of parseWhatsappProductList(productsText)) {
        parsedProducts.push({
          name: p.name,
          priceNaira: p.priceNaira,
          stockOnHand: p.stockOnHand,
          imageUrl: null,
        });
      }
    }
    const placeholderEmail = `pending-${cleanSlug}-${randomBytes(3).toString("hex")}@claim.ondar.ng`;

    const created = await prisma.$transaction(async (tx) => {
      const merchant = await tx.merchant.create({
        data: {
          email: placeholderEmail,
          onboardingState: "COMPLETED",
          onboardingStep: 5,
          businessProfile: {
            create: {
              businessName,
              slug: cleanSlug,
              whatsappNumber: phoneCheck.normalized!,
              city,
              state,
              description,
              brandColor,
              deliveryEnabled: true,
              pickupEnabled: false,
            },
          },
        },
        select: { id: true, email: true },
      });

      for (let i = 0; i < parsedProducts.length; i++) {
        const p = parsedProducts[i];
        const prodSlugBase = p.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 40) || `item-${i + 1}`;
        const prodSlug = `${prodSlugBase}-${randomBytes(2).toString("hex")}`;

        await tx.product.create({
          data: {
            merchantId: merchant.id,
            name: p.name,
            slug: prodSlug,
            priceKobo: BigInt(Math.round(p.priceNaira * 100)),
            stockOnHand: p.stockOnHand,
            status: "ACTIVE",
            trackStock: true,
            ...(p.imageUrl
              ? {
                  images: {
                    create: [{ url: p.imageUrl, position: 0 }],
                  },
                }
              : {}),
          },
        });
      }

      return merchant;
    });

    const claimToken = createStoreClaimToken(created.id, created.email, 14);
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "https://ondar.ng";
    const claimUrl = `${baseUrl}/claim?token=${encodeURIComponent(claimToken)}`;
    const storeUrl = `https://${cleanSlug}.ondar.ng`;
    const waDigits = formatToWhatsappNumber(phoneCheck.normalized);
    const waMessage = `Hi ${businessName}! Your Ondar store (${storeUrl}) is live${
      parsedProducts.length > 0 ? ` with ${parsedProducts.length} products` : ""
    }. Tap here to add your email & password and take over: ${claimUrl}`;
    const whatsappShareUrl = waDigits ? getWhatsappChatUrl(waDigits, waMessage) : null;

    return NextResponse.json({
      success: true,
      merchantId: created.id,
      businessName,
      slug: cleanSlug,
      productCount: parsedProducts.length,
      claimUrl,
      storeUrl,
      whatsappShareUrl,
    });
  } catch (err) {
    return handleApiError(err, "Admin create store error:", "Failed to create store", { success: false });
  }
}
