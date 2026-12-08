import { redirect } from "next/navigation";
import { getCurrentMerchant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonSafe } from "@/lib/json";
import { OnboardingClient } from "./OnboardingClient";

export default async function OnboardingPage() {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    redirect("/login");
  }

  if (merchant.onboardingState === "COMPLETED") {
    redirect("/dashboard");
  }

  const firstProduct = await prisma.product.findFirst({
    where: { merchantId: merchant.id },
    include: { images: { orderBy: { position: "asc" } } },
    orderBy: { createdAt: "desc" },
  });

  const initialData = jsonSafe({
    step: merchant.onboardingStep,
    state: merchant.onboardingState,
    profile: merchant.businessProfile,
    payout: merchant.payoutAccount,
    product: firstProduct
      ? {
          ...firstProduct,
          priceKobo: firstProduct.priceKobo.toString(),
          costKobo: firstProduct.costKobo ? firstProduct.costKobo.toString() : null,
        }
      : null,
  });

  return <OnboardingClient initialData={initialData} />;
}
