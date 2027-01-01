import { handleApiError } from '@/lib/apiError';
import { NextRequest, NextResponse } from "next/server";
import { getCurrentMerchant } from "@/lib/auth";
import { validateImageInput } from "@/lib/imageValidation";
import { uploadImageDataUrlToCloudinary } from "@/lib/cloudinary";
import { prisma } from "@/lib/prisma";
import { CONFIG } from "@/lib/config";
import { resolveBankAccount } from "@/lib/paystack";
import { sendPayoutChangedEmail } from "@/lib/payoutEmail";
import { validateAndNormalizeCustomerPhone } from "@/lib/phone";
import { RESERVED_SLUGS } from "@/lib/reservedSlugs";

export async function GET() {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const firstProduct = await prisma.product.findFirst({
    where: { merchantId: merchant.id },
    include: { images: { orderBy: { position: "asc" } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    success: true,
    step: merchant.onboardingStep,
    state: merchant.onboardingState,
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
    product: firstProduct
      ? {
          ...firstProduct,
          priceKobo: firstProduct.priceKobo.toString(),
          costKobo: firstProduct.costKobo ? firstProduct.costKobo.toString() : null,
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
    const { step } = body;

    if (step === 1) {
      const { businessName, slug } = body;
      if (!businessName || !slug) {
        return NextResponse.json(
          { success: false, error: "Business name and store URL are required." },
          { status: 400 }
        );
      }

      const cleanSlug = slug
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9-]/g, "")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");

      if (cleanSlug.length < 3 || cleanSlug.length > 30) {
        return NextResponse.json(
          { success: false, error: "Store URL must be between 3 and 30 characters." },
          { status: 400 }
        );
      }

      if (RESERVED_SLUGS.has(cleanSlug)) {
        return NextResponse.json(
          { success: false, error: "This store URL is reserved for system use." },
          { status: 400 }
        );
      }

      // Check if slug is taken by someone else
      const existingSlug = await prisma.businessProfile.findFirst({
        where: {
          slug: cleanSlug,
          NOT: { merchantId: merchant.id },
        },
      });

      if (existingSlug) {
        return NextResponse.json(
          { success: false, error: "This store URL is already taken by another merchant." },
          { status: 409 }
        );
      }

      // Upsert BusinessProfile
      await prisma.businessProfile.upsert({
        where: { merchantId: merchant.id },
        update: {
          businessName: businessName.trim(),
          slug: cleanSlug,
        },
        create: {
          merchantId: merchant.id,
          businessName: businessName.trim(),
          slug: cleanSlug,
          whatsappNumber: "",
          city: "",
          state: "Lagos",
          deliveryEnabled: true,
        },
      });

      // Update merchant step to 2
      await prisma.merchant.update({
        where: { id: merchant.id },
        data: { onboardingStep: Math.max(merchant.onboardingStep, 2) },
      });

      return NextResponse.json({ success: true, nextStep: 2 });
    }

    if (step === 2) {
      const { description, logoUrl, whatsappNumber, city, state } = body;

      if (!whatsappNumber || !city || !state) {
        return NextResponse.json(
          { success: false, error: "WhatsApp number, city, and state are required." },
          { status: 400 }
        );
      }

      const phoneCheck = validateAndNormalizeCustomerPhone(String(whatsappNumber));
      if (!phoneCheck.isValid) {
        return NextResponse.json(
          { success: false, error: phoneCheck.error || "Please enter a valid WhatsApp number." },
          { status: 400 }
        );
      }

      const logoCheck = validateImageInput(logoUrl, "Store logo");
      if (!logoCheck.ok) {
        return NextResponse.json(
          { success: false, error: logoCheck.error },
          { status: logoCheck.status }
        );
      }

      const uploadedLogoUrl = logoCheck.value
        ? await uploadImageDataUrlToCloudinary(logoCheck.value, "logos")
        : logoCheck.value;

      await prisma.businessProfile.update({
        where: { merchantId: merchant.id },
        data: {
          description: description?.trim() || null,
          logoUrl: uploadedLogoUrl,
          whatsappNumber: phoneCheck.normalized,
          city: city.trim(),
          state: state.trim(),
        },
      });

      // Seed a default shipping rate for the store's home state if none configured yet
      const existingRateCount = await prisma.shippingRate.count({
        where: { merchantId: merchant.id },
      });
      if (existingRateCount === 0 && state?.trim()) {
        await prisma.shippingRate.create({
          data: {
            merchantId: merchant.id,
            state: state.trim(),
            deliveryName: "Standard Delivery",
            isFree: true,
            feeKobo: BigInt(0),
          },
        });
      }

      // Update merchant step to 3
      await prisma.merchant.update({
        where: { id: merchant.id },
        data: { onboardingStep: Math.max(merchant.onboardingStep, 3) },
      });

      return NextResponse.json({ success: true, nextStep: 3 });
    }

    if (step === 3) {
      const { name, photoUrl, priceNaira, stockQuantity } = body;

      const photoCheck = validateImageInput(photoUrl, "Product image");
      if (!photoCheck.ok) {
        return NextResponse.json(
          { success: false, error: photoCheck.error },
          { status: photoCheck.status }
        );
      }

      if (!name || !name.trim()) {
        return NextResponse.json(
          { success: false, error: "Product name is required." },
          { status: 400 }
        );
      }

      const parsedPrice = parseFloat(priceNaira);
      if (isNaN(parsedPrice) || parsedPrice <= 0) {
        return NextResponse.json(
          { success: false, error: "Please enter a valid price." },
          { status: 400 }
        );
      }

      const parsedStock = parseInt(stockQuantity, 10);
      if (isNaN(parsedStock) || parsedStock < 0) {
        return NextResponse.json(
          { success: false, error: "Please enter a valid stock quantity." },
          { status: 400 }
        );
      }

      // 1 Naira = 100 Kobo
      const priceKobo = BigInt(Math.round(parsedPrice * 100));
      const productSlug = name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-") || `product-${Date.now()}`;

      // Check for existing first product to update or create
      const existingProduct = await prisma.product.findFirst({
        where: { merchantId: merchant.id },
        orderBy: { createdAt: "asc" },
      });

      const uploadedPhotoUrl = photoCheck.value
        ? await uploadImageDataUrlToCloudinary(photoCheck.value, "products")
        : photoCheck.value;

      let product;
      if (existingProduct) {
        product = await prisma.product.update({
          where: { id: existingProduct.id },
          data: {
            name: name.trim(),
            slug: productSlug,
            priceKobo,
            stockOnHand: parsedStock,
            status: "ACTIVE",
          },
        });

        if (uploadedPhotoUrl) {
          await prisma.productImage.deleteMany({ where: { productId: product.id } });
          await prisma.productImage.create({
            data: {
              productId: product.id,
              url: uploadedPhotoUrl,
              position: 0,
            },
          });
        }
      } else {
        product = await prisma.product.create({
          data: {
            merchantId: merchant.id,
            name: name.trim(),
            slug: productSlug,
            priceKobo,
            stockOnHand: parsedStock,
            status: "ACTIVE",
            images: uploadedPhotoUrl
              ? {
                  create: [{ url: uploadedPhotoUrl, position: 0 }],
                }
              : undefined,
          },
        });
      }

      // Update merchant step to 4
      await prisma.merchant.update({
        where: { id: merchant.id },
        data: { onboardingStep: Math.max(merchant.onboardingStep, 4) },
      });

      return NextResponse.json({
        success: true,
        nextStep: 4,
        productId: product.id,
        productSlug: product.slug,
      });
    }

    if (step === 4) {
      if (merchant.onboardingState === "COMPLETED") {
        return NextResponse.json(
          {
            success: false,
            error: "Onboarding is already completed. Update your payout account from Payout Settings.",
          },
          { status: 403 }
        );
      }
      const { bankCode, bankName, accountNumber, accountName } = body;

      if (!bankCode || !bankName || !accountNumber || !accountName) {
        return NextResponse.json(
          { success: false, error: "All bank account details are required." },
          { status: 400 }
        );
      }

      const cleanAccount = String(accountNumber).trim();
      if (!/^\d{10}$/.test(cleanAccount)) {
        return NextResponse.json(
          { success: false, error: "Account number must be exactly 10 digits." },
          { status: 400 }
        );
      }

      let resolvedAccountName = String(accountName).trim();
      if (CONFIG.ENABLE_PAYSTACK || process.env.PAYSTACK_SECRET_KEY) {
        try {
          const resolved = await resolveBankAccount(cleanAccount, String(bankCode).trim());
          resolvedAccountName = resolved.account_name;
        } catch {
          return NextResponse.json(
            {
              success: false,
              error: "Could not verify bank account details. Please check the bank and account number.",
            },
            { status: 400 }
          );
        }
      }

      // Check if merchant already has a business profile
      const businessName = merchant.businessProfile?.businessName || "Ondar Merchant";

      let subaccountCode = `SUB_${merchant.id.slice(0, 10)}`;
      if (CONFIG.ENABLE_PAYSTACK) {
        try {
          const { createPaystackSubaccount } = await import("@/lib/paystack");
          const sub = await createPaystackSubaccount({
            businessName,
            settlementBank: bankCode,
            accountNumber,
            percentageCharge: 0,
          });
          if (sub?.subaccount_code) {
            subaccountCode = sub.subaccount_code;
          }
        } catch (paystackErr: unknown) {
          console.warn("Paystack subaccount creation warning in onboarding:", paystackErr);
        }
      }

      await prisma.payoutAccount.upsert({
        where: { merchantId: merchant.id },
        update: {
          bankCode,
          bankName,
          accountNumber,
          accountName: resolvedAccountName,
          paystackSubaccountCode: subaccountCode,
          isVerified: true,
        },
        create: {
          merchantId: merchant.id,
          bankCode,
          bankName,
          accountNumber,
          accountName: resolvedAccountName,
          paystackSubaccountCode: subaccountCode,
          isVerified: true,
        },
      });

      // Update merchant step to 5 and complete onboarding
      await prisma.merchant.update({
        where: { id: merchant.id },
        data: {
          onboardingStep: Math.max(merchant.onboardingStep, 5),
          onboardingState: "COMPLETED",
        },
      });

      await sendPayoutChangedEmail({
        toEmail: merchant.email,
        storeName: businessName,
        bankName: String(bankName).trim(),
        maskedAccount: `••••••${cleanAccount.slice(-4)}`,
        accountName: resolvedAccountName,
      });

      return NextResponse.json({ success: true, nextStep: 5 });
    }

    if (step === 5) {
      // Finalize onboarding completion
      await prisma.merchant.update({
        where: { id: merchant.id },
        data: {
          onboardingStep: 5,
          onboardingState: "COMPLETED",
        },
      });

      return NextResponse.json({ success: true, redirectTo: "/dashboard" });
    }


    return NextResponse.json({ success: false, error: "Invalid onboarding step." }, { status: 400 });
  } catch (error: unknown) {
    return handleApiError(error, "Onboarding error:", "Failed to save onboarding details.", { success: false });
  }
}

