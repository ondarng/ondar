import StorePoliciesPage from "@/app/s/[slug]/policies/page";
import { resolveSlugForCustomHost } from "@/lib/resolveCustomDomainSlug";

export default async function CustomDomainPoliciesPage({
  params,
  searchParams,
}: {
  params: Promise<{ host: string }>;
  searchParams: Promise<{ previewTemplate?: string }>;
}) {
  const { host } = await params;
  const slug = await resolveSlugForCustomHost(host);
  return StorePoliciesPage({
    params: Promise.resolve({ slug }),
    searchParams,
  });
}
