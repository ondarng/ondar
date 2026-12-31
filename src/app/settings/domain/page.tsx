import { redirect } from "next/navigation";
import { getCurrentMerchant } from "@/lib/auth";
import { buildDefaultDnsRecords, verifyDomainOnVercel } from "@/lib/customDomains";
import { prisma } from "@/lib/prisma";
import { CustomDomainClient } from "@/components/storefront/CustomDomainClient";

export default async function CustomDomainSettingsPage() {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    redirect("/login");
  }

  const profile = await prisma.businessProfile.findUnique({
    where: { merchantId: merchant.id },
    select: {
      slug: true,
      customDomain: true,
      customDomainVerified: true,
    },
  });

  const domain = profile?.customDomain || null;
  const vercelStatus = domain
    ? await verifyDomainOnVercel(domain)
    : {
        configured: Boolean(process.env.VERCEL_TOKEN && process.env.VERCEL_PROJECT_ID),
        verified: false,
        dnsRecords: [],
      };

  return (
    <CustomDomainClient
      storeSlug={profile?.slug || "shop"}
      initialDomain={domain}
      initialVerified={
        domain
          ? vercelStatus.configured
            ? vercelStatus.verified
            : Boolean(profile?.customDomainVerified)
          : false
      }
      initialVercelConfigured={vercelStatus.configured}
      initialDnsRecords={
        domain
          ? vercelStatus.dnsRecords.length > 0
            ? vercelStatus.dnsRecords
            : buildDefaultDnsRecords(domain)
          : []
      }
    />
  );
}
