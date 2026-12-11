import type { Metadata } from "next";
import { CONFIG } from "@/lib/config";
import localFont from "next/font/local";
import { Suspense } from "react";
import "./globals.css";
import { VersionSync } from "@/components/VersionSync";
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

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "Ondar — Create Your Nigerian Online Store & Collect Bank Transfers",
    template: "%s | Ondar",
  },
  description:
    `Ondar is the tool for sellers who do everything alone: a store link, every order, every customer, and who still owes you, all in one place. ${CONFIG.TRIAL_DAYS} days free, no card needed, then ₦${CONFIG.FOUNDING_PRICE_NAIRA.toLocaleString("en-NG")}/month founding-member price with no commission on sales.`,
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
    title: "Ondar — Sell Faster, Stress Less",
    description:
      "The simplest way for Nigerian SMEs to launch an online store, accept direct bank transfers, track stock, and manage customers.",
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
    title: "Ondar — Sell Faster, Stress Less",
    description:
      `Run your whole business from your phone. Store link, orders, customers, and debt tracking in one place. ${CONFIG.TRIAL_DAYS} days free, then ₦${CONFIG.FOUNDING_PRICE_NAIRA.toLocaleString("en-NG")}/month with no commission on sales.`,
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
        {children}
      </body>
    </html>
  );
}
