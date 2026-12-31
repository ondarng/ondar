import { NextRequest, NextResponse } from "next/server";

export function proxy(req: NextRequest) {
  const url = req.nextUrl;
  const rawHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "ondar.ng";
  const currentHost = rawHost.split(",")[0].trim().replace(`:${url.port}`, "").replace(/:\d+$/, "");
  const search = url.search || "";

  // Strictly reserve ondar.ng/... for Ondar itself:
  // Redirect any /s/[slug]... path on root domain (or www) to https://[slug].ondar.ng/...
  if (
    (currentHost === rootDomain || currentHost === `www.${rootDomain}`) &&
    url.pathname.startsWith("/s/")
  ) {
    const rest = url.pathname.slice("/s/".length);
    const [targetSlug, ...segments] = rest.split("/");
    if (targetSlug) {
      const cleanSub = targetSlug.toLowerCase().trim();
      if (!/^[a-z0-9][a-z0-9-]*$/.test(cleanSub)) {
        return NextResponse.next();
      }
      const rawPath = segments.length > 0 ? `/${segments.join("/")}` : "/";
      const targetPath = rawPath.replace(/^\/+/, "/");
      return NextResponse.redirect(
        new URL(`${targetPath}${search}`, `https://${cleanSub}.${rootDomain}`),
        308
      );
    }
  }

  // If the pathname already starts with /s/ or /domain/, don't double-prefix it
  if (url.pathname.startsWith("/s/") || url.pathname.startsWith("/domain/")) {
    return NextResponse.next();
  }

  // Prevent routing core merchant/auth screens on store subdomains or custom domains
  const isCoreAppRoute =
    url.pathname.startsWith("/dashboard") ||
    url.pathname.startsWith("/login") ||
    url.pathname.startsWith("/register") ||
    url.pathname.startsWith("/onboarding") ||
    url.pathname.startsWith("/orders") ||
    url.pathname.startsWith("/inventory") ||
    url.pathname.startsWith("/settings") ||
    url.pathname.startsWith("/customers") ||
    url.pathname.startsWith("/more") ||
    url.pathname.startsWith("/admin") ||
    url.pathname.startsWith("/academy") ||
    url.pathname.startsWith("/help") ||
    url.pathname.startsWith("/debts") ||
    url.pathname.startsWith("/claim") ||
    url.pathname.startsWith("/analytics") ||
    url.pathname.startsWith("/storefront");

  // Custom domain routing (e.g. amarastudio.com -> /domain/amarastudio.com/...)
  const normalizedHost = currentHost.toLowerCase();
  const isPlatformHost =
    !normalizedHost ||
    normalizedHost === rootDomain ||
    normalizedHost === `www.${rootDomain}` ||
    normalizedHost === "localhost" ||
    normalizedHost === "127.0.0.1" ||
    normalizedHost.endsWith(".vercel.app") ||
    normalizedHost.endsWith(".netlify.app");

  if (!normalizedHost.endsWith(`.${rootDomain}`)) {
    if (isPlatformHost) {
      return NextResponse.next();
    }
    if (isCoreAppRoute) {
      return NextResponse.redirect(new URL(url.pathname + search, `https://${rootDomain}`));
    }
    const cleanCustomHost = normalizedHost.startsWith("www.")
      ? normalizedHost.slice(4)
      : normalizedHost;
    const rewritePath =
      url.pathname === "/"
        ? `/domain/${encodeURIComponent(cleanCustomHost)}${search}`
        : `/domain/${encodeURIComponent(cleanCustomHost)}${url.pathname}${search}`;
    return NextResponse.rewrite(new URL(rewritePath, req.url));
  }

  const subdomain = normalizedHost.replace(`.${rootDomain}`, "").trim();
  if (!subdomain || subdomain === "www" || subdomain === "app") {
    return NextResponse.next();
  }

  if (isCoreAppRoute) {
    const targetUrl = new URL(url.pathname + search, `https://${rootDomain}`);
    return NextResponse.redirect(targetUrl);
  }

  if (url.pathname.startsWith("/p/")) {
    const productSlug = url.pathname.slice("/p/".length);
    return NextResponse.rewrite(new URL(`/s/${subdomain}/p/${productSlug}${search}`, req.url));
  }

  if (url.pathname === "/") {
    return NextResponse.rewrite(new URL(`/s/${subdomain}${search}`, req.url));
  }

  return NextResponse.rewrite(new URL(`/s/${subdomain}${url.pathname}${search}`, req.url));
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icon.png).*)"],
};
