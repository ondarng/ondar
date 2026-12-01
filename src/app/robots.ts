import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://ondar.ng";

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/academy", "/help", "/register", "/login", "/privacy", "/terms"],
        disallow: [
          "/admin",
          "/api/",
          "/dashboard",
          "/orders",
          "/inventory",
          "/settings",
          "/more",
          "/customers",
          "/debts",
          "/analytics",
          "/onboarding",
          "/s/",
        ],
      },
    ],
    sitemap: `${baseUrl.replace(/\/$/, "")}/sitemap.xml`,
    host: baseUrl.replace(/\/$/, ""),
  };
}
