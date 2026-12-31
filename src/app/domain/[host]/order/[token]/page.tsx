import PublicOrderPage from "@/app/s/[slug]/order/[token]/page";
import { resolveSlugForCustomHost } from "@/lib/resolveCustomDomainSlug";

export default async function CustomDomainOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ host: string; token: string }>;
  searchParams: Promise<{ reference?: string; trxref?: string; previewTemplate?: string }>;
}) {
  const { host, token } = await params;
  const slug = await resolveSlugForCustomHost(host);
  return PublicOrderPage({
    params: Promise.resolve({ slug, token }),
    searchParams,
  });
}
