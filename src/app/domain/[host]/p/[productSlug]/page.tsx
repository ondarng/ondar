import PublicProductPage from "@/app/s/[slug]/p/[productSlug]/page";
import { resolveSlugForCustomHost } from "@/lib/resolveCustomDomainSlug";

export default async function CustomDomainProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ host: string; productSlug: string }>;
  searchParams: Promise<{ previewTemplate?: string }>;
}) {
  const { host, productSlug } = await params;
  const slug = await resolveSlugForCustomHost(host);
  return PublicProductPage({
    params: Promise.resolve({ slug, productSlug }),
    searchParams,
  });
}
