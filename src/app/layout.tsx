import type { Metadata } from "next";
import { CONFIG } from "@/lib/config";
import localFont from "next/font/local";
import { Suspense } from "react";
import "./globals.css";
import { VersionSync } from "@/components/VersionSync";
import { FestiveSnow } from "@/components/FestiveSnow";
import { RouteProgressBar } from "@/components/RouteProgressBar";
import { PlatformBeacon } from "@/components/PlatformBeacon";

const geistSans = localFont({
  src: "./fonts/geist-latin.woff2",
  variable: "--font-geist-sans",
});

const geistMono = localFont({
  src: "./fonts/geist-mono-latin.woff2",
  variable: "--font-geist-mono",
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://ondar.ng";
const ONDAR_TAGLINE =
  "Ondar is the tool for sellers who do everything alone: a store link, every order, every customer, and who still owes you, in one place.";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "Ondar: Run your whole business from your phone.",
    template: "%s | Ondar",
  },
  description: ONDAR_TAGLINE,
  keywords: [
    "Ondar",
    "online store builder Nigeria",
    "WhatsApp storefront Nigeria",
    "sell online Nigeria",
    "bank transfer checkout Nigeria",
    "Nigerian SME ecommerce",
    "Instagram shop Nigeria",
    "Ondar Academy",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: appUrl,
    siteName: "Ondar",
    title: "Ondar",
    description: ONDAR_TAGLINE,
    images: [
      {
        url: "/ondar-icon.png",
        width: 512,
        height: 512,
        alt: "Ondar",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@ondarng",
    creator: "@ondarng",
    title: "Ondar",
    description: ONDAR_TAGLINE,
    images: ["/ondar-icon.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
    },
  },
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
  icons: {
    icon: "/ondar-icon.png",
    apple: "/ondar-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Ondar",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: "Ondar",
      url: "https://ondar.ng",
      logo: "https://ondar.ng/ondar-icon.png",
      sameAs: ["https://x.com/ondarng"],
      contactPoint: {
        "@type": "ContactPoint",
        telephone: "+2347070911530",
        contactType: "customer support",
        areaServed: "NG",
      },
    },
    {
      "@type": "WebSite",
      name: "Ondar",
      url: "https://ondar.ng",
    },
    {
      "@type": "SoftwareApplication",
      name: "Ondar",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      url: "https://ondar.ng",
      offers: {
        "@type": "Offer",
        price: String(CONFIG.FOUNDING_PRICE_NAIRA),
        priceCurrency: "NGN",
        description:
          `Founding-member price: ₦${CONFIG.FOUNDING_PRICE_NAIRA.toLocaleString("en-NG")} a month (kept for ${CONFIG.FOUNDING_LOCK_MONTHS} months). ${CONFIG.TRIAL_DAYS} days free, no card needed. No commission on your sales.`,
      },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="min-h-screen bg-[#FDFDFD] text-neutral-900 antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <Suspense fallback={null}>
          <RouteProgressBar />
          <PlatformBeacon />
        </Suspense>
        <VersionSync />
        <FestiveSnow />
        {children}
      </body>
    </html>
  );
}
