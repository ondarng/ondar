import PublicStorefrontPage from "@/app/s/[slug]/page";
import { resolveSlugForCustomHost } from "@/lib/resolveCustomDomainSlug";

export default async function CustomDomainHomePage({
  params,
  searchParams,
}: {
  params: Promise<{ host: string }>;
  searchParams: Promise<{ previewTemplate?: string; search?: string }>;
}) {
  const { host } = await params;
  const slug = await resolveSlugForCustomHost(host);
  return PublicStorefrontPage({
    params: Promise.resolve({ slug }),
    searchParams,
  });
}
