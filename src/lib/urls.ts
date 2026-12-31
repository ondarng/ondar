/**
 * Formats store and product URLs cleanly across Localhost and Production.
 *
 * In local development (localhost):
 * - Store URL:   `localhost:3000/s/[slug]`  (clickable immediately!)
 * - Product URL: `localhost:3000/s/[slug]/p/[productSlug]`
 *
 * In production (ondar.ng or custom domain):
 * - Store URL:   `[slug].ondar.ng` (or `[slug].[domain]`)
 * - Product URL: `[slug].ondar.ng/p/[productSlug]`
 */
export function getStoreUrls(
  slug: string,
  productSlug?: string,
  serverHost?: string,
  serverProto?: string,
  customDomain?: string | null
) {
  const cleanSlug = (slug || "shop").toLowerCase().trim().replace(/[^a-z0-9-]/g, "") || "shop";
  const cleanProductSlug = (productSlug || "product").toLowerCase().trim().replace(/[^a-z0-9-]/g, "") || "product";

  const cleanCustomDomain = customDomain?.toLowerCase().trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (cleanCustomDomain) {
    const displayStore = cleanCustomDomain;
    const fullStore = `https://${cleanCustomDomain}`;
    const displayProduct = `${cleanCustomDomain}/p/${cleanProductSlug}`;
    const fullProduct = `https://${displayProduct}`;
    return {
      isLocalhost: false,
      displayStore,
      fullStore,
      displayProduct,
      fullProduct,
    };
  }

  // Check if we are running in browser or given server host
  const isBrowser = typeof window !== "undefined";
  const rawHost =
    serverHost ||
    (isBrowser
      ? window.location.host
      : process.env.NEXT_PUBLIC_APP_URL
      ? new URL(process.env.NEXT_PUBLIC_APP_URL).host
      : "localhost:3000");

  const host = rawHost.replace(/:\d+$/, (match) =>
    match === ":80" || match === ":443" ? "" : match
  );

  const protocol = serverProto
    ? serverProto.endsWith(":")
      ? serverProto
      : `${serverProto}:`
    : isBrowser
    ? window.location.protocol
    : host.includes("localhost") || host.includes("127.0.0.1")
    ? "http:"
    : "https:";

  const isLocalhost = host.includes("localhost") || host.includes("127.0.0.1");
  const isStaging = host.includes("vercel.app") || host.includes("netlify.app");

  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "ondar.ng";
  // Only use subdomain routing if explicitly on the real root domain (e.g. ondar.ng), not localhost or staging
  const supportsSubdomains =
    !isLocalhost && !isStaging && (host === rootDomain || host.endsWith(`.${rootDomain}`));

  if (!supportsSubdomains) {
    const displayStore = `${host}/s/${cleanSlug}`;
    const fullStore = `${protocol}//${displayStore}`;
    const displayProduct = `${host}/s/${cleanSlug}/p/${cleanProductSlug}`;
    const fullProduct = `${protocol}//${displayProduct}`;

    return {
      isLocalhost: true,
      displayStore,
      fullStore,
      displayProduct,
      fullProduct,
    };
  }

  // Production root domain (e.g. ondar.ng)
  const displayStore = `${cleanSlug}.${rootDomain}`;
  const fullStore = `https://${displayStore}`;
  const displayProduct = `${cleanSlug}.${rootDomain}/p/${cleanProductSlug}`;
  const fullProduct = `https://${displayProduct}`;

  return {
    isLocalhost: false,
    displayStore,
    fullStore,
    displayProduct,
    fullProduct,
  };
}

/**
 * Generates custom checkout URLs using subdomain in production ([slug].ondar.ng/checkout?custom=...)
 * and path prefix in development (localhost:3000/s/[slug]/checkout?custom=...).
 */
export function getCustomCheckoutUrl(
  slug: string,
  token: string,
  serverHost?: string,
  serverProto?: string,
  customDomain?: string | null
) {
  const cleanSlug = (slug || "shop").toLowerCase().trim().replace(/[^a-z0-9-]/g, "") || "shop";
  const urls = getStoreUrls(cleanSlug, undefined, serverHost, serverProto, customDomain);

  if (!urls.isLocalhost) {
    return {
      isLocalhost: false,
      displayUrl: `${urls.displayStore}/checkout?custom=${token}`,
      fullUrl: `${urls.fullStore}/checkout?custom=${token}`,
    };
  }

  return {
    isLocalhost: true,
    displayUrl: `${urls.displayStore}/checkout?custom=${token}`,
    fullUrl: `${urls.fullStore}/checkout?custom=${token}`,
  };
}

/**
 * Generates customer order tracking / receipt URLs using subdomain in production ([slug].ondar.ng/order/...)
 * and path prefix in development (localhost:3000/s/[slug]/order/...).
 */
export function getOrderTrackingUrl(
  slug: string,
  publicToken: string,
  serverHost?: string,
  serverProto?: string,
  customDomain?: string | null
) {
  const cleanSlug = (slug || "shop").toLowerCase().trim().replace(/[^a-z0-9-]/g, "") || "shop";
  const urls = getStoreUrls(cleanSlug, undefined, serverHost, serverProto, customDomain);

  if (!urls.isLocalhost) {
    return {
      isLocalhost: false,
      displayUrl: `${urls.displayStore}/order/${publicToken}`,
      fullUrl: `${urls.fullStore}/order/${publicToken}`,
    };
  }

  return {
    isLocalhost: true,
    displayUrl: `${urls.displayStore}/order/${publicToken}`,
    fullUrl: `${urls.fullStore}/order/${publicToken}`,
  };
}

/**
 * Accurately determines the request origin across Localhost, Vercel preview, and Production.
 * Prioritizes x-forwarded-host and x-forwarded-proto so redirects and callbacks never send
 * users to internal proxy hosts or localhost when deployed on production or preview environments.
 */
function isAllowedHost(candidate: string): boolean {
  const hostOnly = candidate.split(":")[0].toLowerCase();
  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "ondar.ng").toLowerCase();
  let appHost = "";
  if (process.env.NEXT_PUBLIC_APP_URL) {
    try {
      appHost = new URL(process.env.NEXT_PUBLIC_APP_URL).hostname.toLowerCase();
    } catch {
      // ignore
    }
  }
  return (
    hostOnly === "localhost" ||
    hostOnly === "127.0.0.1" ||
    hostOnly === rootDomain ||
    hostOnly.endsWith(`.${rootDomain}`) ||
    hostOnly.endsWith(".vercel.app") ||
    hostOnly.endsWith(".netlify.app") ||
    (Boolean(appHost) && hostOnly === appHost)
  );
}

export function getRequestOrigin(req: Request | { headers: Headers; url?: string }): string {
  const headers = req.headers instanceof Headers ? req.headers : new Headers(req.headers as any);
  const rawForwardedHost = headers.get("x-forwarded-host");
  const forwardedHost = rawForwardedHost ? rawForwardedHost.split(",")[0].trim() : null;
  const rawProto = headers.get("x-forwarded-proto");
  const forwardedProto = rawProto && rawProto.split(",")[0].trim() === "http" ? "http" : "https";
  if (forwardedHost && isAllowedHost(forwardedHost)) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  const host = headers.get("host");
  if (host && isAllowedHost(host)) {
    const proto = host.includes("localhost") || host.includes("127.0.0.1") ? "http" : "https";
    return `${proto}://${host}`;
  }
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  }
  if ("url" in req && typeof req.url === "string") {
    try {
      return new URL(req.url).origin;
    } catch {
      // Fallback
    }
  }
  return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
}
