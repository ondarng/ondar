import PublicCheckoutPage from "@/app/s/[slug]/checkout/page";
import { resolveSlugForCustomHost } from "@/lib/resolveCustomDomainSlug";

export default async function CustomDomainCheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ host: string }>;
  searchParams: Promise<{
    custom?: string;
    token?: string;
    product?: string;
    buy?: string;
    qty?: string;
    variant?: string;
    previewTemplate?: string;
  }>;
}) {
  const { host } = await params;
  const slug = await resolveSlugForCustomHost(host);
  return PublicCheckoutPage({
    params: Promise.resolve({ slug }),
    searchParams,
  });
}
