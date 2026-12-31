import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/apiError";
import { getCurrentMerchant } from "@/lib/auth";
import {
  attachDomainToVercel,
  buildDefaultDnsRecords,
  normalizeCustomDomain,
  removeDomainFromVercel,
  verifyDomainOnVercel,
} from "@/lib/customDomains";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const profile = await prisma.businessProfile.findUnique({
      where: { merchantId: merchant.id },
      select: {
        slug: true,
        customDomain: true,
        customDomainVerified: true,
      },
    });

    const domain = profile?.customDomain || null;
    const status = domain
      ? await verifyDomainOnVercel(domain)
      : { configured: Boolean(process.env.VERCEL_TOKEN && process.env.VERCEL_PROJECT_ID), verified: false, dnsRecords: [] };

    if (domain && status.configured && status.verified !== Boolean(profile?.customDomainVerified)) {
      await prisma.businessProfile.update({
        where: { merchantId: merchant.id },
        data: { customDomainVerified: status.verified },
      });
    }

    return NextResponse.json({
      success: true,
      slug: profile?.slug || "shop",
      customDomain: domain,
      customDomainVerified: domain
        ? status.configured
          ? status.verified
          : Boolean(profile?.customDomainVerified)
        : false,
      vercelConfigured: status.configured,
      dnsRecords: domain ? status.dnsRecords : [],
    });
  } catch (error) {
    return handleApiError(error, "Custom domain GET error:", "Failed to load custom domain settings.", {
      success: false,
    });
  }
}

export async function POST(req: NextRequest) {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const check = normalizeCustomDomain(body?.domain);
    if (!check.ok) {
      return NextResponse.json({ success: false, error: check.error }, { status: 400 });
    }

    const existing = await prisma.businessProfile.findFirst({
      where: {
        customDomain: check.domain,
        merchantId: { not: merchant.id },
      },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: "This domain is already connected to another Ondar store." },
        { status: 409 }
      );
    }

    const current = await prisma.businessProfile.findUnique({
      where: { merchantId: merchant.id },
      select: { customDomain: true },
    });

    if (current?.customDomain && current.customDomain !== check.domain) {
      await removeDomainFromVercel(current.customDomain);
    }

    const vercelStatus = await attachDomainToVercel(check.domain);
    if (vercelStatus.error && vercelStatus.configured) {
      return NextResponse.json(
        { success: false, error: vercelStatus.error },
        { status: 400 }
      );
    }

    const updated = await prisma.businessProfile.update({
      where: { merchantId: merchant.id },
      data: {
        customDomain: check.domain,
        customDomainVerified: vercelStatus.configured ? vercelStatus.verified : false,
      },
      select: {
        customDomain: true,
        customDomainVerified: true,
      },
    });

    return NextResponse.json({
      success: true,
      customDomain: updated.customDomain,
      customDomainVerified: updated.customDomainVerified,
      vercelConfigured: vercelStatus.configured,
      dnsRecords:
        vercelStatus.dnsRecords.length > 0
          ? vercelStatus.dnsRecords
          : buildDefaultDnsRecords(check.domain),
    });
  } catch (error) {
    return handleApiError(error, "Custom domain POST error:", "Could not connect custom domain.", {
      success: false,
    });
  }
}

export async function PATCH() {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const profile = await prisma.businessProfile.findUnique({
      where: { merchantId: merchant.id },
      select: { customDomain: true },
    });

    if (!profile?.customDomain) {
      return NextResponse.json(
        { success: false, error: "Connect a domain first before verifying DNS." },
        { status: 400 }
      );
    }

    const vercelStatus = await verifyDomainOnVercel(profile.customDomain);

    const updated = await prisma.businessProfile.update({
      where: { merchantId: merchant.id },
      data: {
        customDomainVerified: vercelStatus.configured ? vercelStatus.verified : false,
      },
      select: {
        customDomain: true,
        customDomainVerified: true,
      },
    });

    return NextResponse.json({
      success: true,
      customDomain: updated.customDomain,
      customDomainVerified: updated.customDomainVerified,
      vercelConfigured: vercelStatus.configured,
      dnsRecords: vercelStatus.dnsRecords,
      error: vercelStatus.error,
    });
  } catch (error) {
    return handleApiError(error, "Custom domain PATCH error:", "Could not verify domain DNS.", {
      success: false,
    });
  }
}

export async function DELETE() {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const current = await prisma.businessProfile.findUnique({
      where: { merchantId: merchant.id },
      select: { customDomain: true },
    });

    if (current?.customDomain) {
      await removeDomainFromVercel(current.customDomain);
    }

    await prisma.businessProfile.update({
      where: { merchantId: merchant.id },
      data: {
        customDomain: null,
        customDomainVerified: false,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error, "Custom domain DELETE error:", "Could not disconnect domain.", {
      success: false,
    });
  }
}
