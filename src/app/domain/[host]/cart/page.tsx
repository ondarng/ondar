import PublicCartPage from "@/app/s/[slug]/cart/page";
import { resolveSlugForCustomHost } from "@/lib/resolveCustomDomainSlug";

export default async function CustomDomainCartPage({
  params,
  searchParams,
}: {
  params: Promise<{ host: string }>;
  searchParams: Promise<{ previewTemplate?: string }>;
}) {
  const { host } = await params;
  const slug = await resolveSlugForCustomHost(host);
  return PublicCartPage({
    params: Promise.resolve({ slug }),
    searchParams,
  });
}
