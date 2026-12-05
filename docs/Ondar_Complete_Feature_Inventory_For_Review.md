# Ondar — Complete Feature & Technical Capability Inventory
**Date:** December 5, 2026  
**Platform URL:** https://ondar.ng  
**Storefront Subdomains:** https://[store-slug].ondar.ng  
**Target Market:** Nigerian SMEs & Social Commerce Sellers (Instagram, WhatsApp, TikTok, Walk-in)  
**Business Model Status:** Zero-cut software & order-recording platform (0% commission on merchant sales; Paystack online checkout & automated email/SMS alerts gated/waitlisted pending CAC/compliance & API keys).

---

## 1. Public Brand, Education, Support & SEO (`ondar.ng`)
- **Landing Page (`/`):** Product overview, interactive live app demo (`LiveAppDemo`), 5-template preview switcher, analytics preview frame, claim-your-store-link CTA, FAQ accordion, social links (`https://x.com/ondarng`), and WhatsApp support (`07070911530`).
- **Ondar Academy (`/academy`):** Public, searchable learning hub with 9 Nigerian-SME-focused playbooks across 3 tracks (*Launch & First Sale*, *Operations & Fulfillment*, *Growth & Repeat Sales*), key takeaways, action checklists, `localStorage` completion tracking, and direct deep-links into Ondar merchant tools.
- **Help Center (`/help`):** Public, searchable troubleshooting hub with 10 guides across 5 categories, `?topic=signup|login` deep-linking from auth screens, `FAQPage` JSON-LD structured data, and WhatsApp/phone support fallback.
- **Legal Pages (`/privacy`, `/terms`):** Public Privacy Policy and Terms of Service explicitly aligned with Ondar's zero-cut, direct-to-merchant payment model.
- **SEO & Subdomain Isolation:**
  - `src/proxy.ts` enforces strict domain separation: `ondar.ng/...` is reserved exclusively for Ondar; any `/s/[slug]...` request on `ondar.ng` or `www.ondar.ng` permanently redirects (`308`) to `https://[slug].ondar.ng/...`.
  - Dynamic `/sitemap.xml` and `/robots.txt` blocking internal merchant/admin routes.
  - `Schema.org` JSON-LD (`Organization`, `WebSite`, `SoftwareApplication`, `Store`, `Product` with NGN price & stock availability, `FAQPage`), OpenGraph, Twitter Cards, canonical URLs, and Google Search Console verification support (`NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`).

---

## 2. Authentication, Security & Onboarding
- **Auth Flows (`/register`, `/login`, `/forgot-password`, `/reset-password`, `/api/auth/*`):**
  - Email + password signup/login and Google OAuth (`/api/auth/google`, `/api/auth/callback`, `/api/auth/sync-session`).
  - Passcode-protected Admin auth (`/api/admin/auth`).
  - Re-authentication gate (password or Google) before editing sensitive bank/payout details (`/settings/payouts/reauth/*`).
- **4-Step Guided Merchant Onboarding (`/onboarding`, `/api/onboarding`):**
  1. Business name & live unique store slug check (`/api/slug/check`).
  2. Nigerian WhatsApp number, State/City, description, and client-side compressed logo upload.
  3. First product creation (compressed photo, price in ₦, stock count).
  4. Bank account setup & NUBAN verification (`/api/banks`, `/api/banks/resolve`).
- **Security & Reliability Controls (`src/lib/*`):**
  - **Multi-Tenant Isolation (`owned.ts`):** Every merchant API enforces `merchantId` scoping.
  - **AES-256-GCM Encryption (`encryption.ts`):** Encrypts stored Paystack secret keys at rest.
  - **Rate Limiting (`rateLimit.ts`):** Protects sensitive auth/API endpoints.
  - **Integer-Kobo Arithmetic (`fees.ts`):** All prices, discounts, shipping fees, and totals are stored and computed in integer `BigInt` kobo (eliminates floating-point rounding bugs).
  - **Serverless DB Resilience (`prisma.ts`):** Production connection pooling (`max: 1` per lambda) with automatic retry on transient PgBouncer/pooler errors (`P1001`, `EMAXCONNSESSION`, etc.).
  - **Client Version Sync (`VersionSync.tsx`, `/api/version`):** Automatically detects new deployments so mobile users don't run stale cached bundles.

---

## 3. Merchant Core Workspace
- **Merchant Dashboard (`/dashboard`):** Live store URL, copy/share shortcuts, summary KPIs, and pending action prompts.
- **In-App Notifications (`/api/notifications`, `NotificationsModal`):** Live alerts for claimed bank transfers, flagged orders, unfulfilled orders (`TO_FULFIL`), **low-stock / out-of-stock products**, and incomplete business profile fields.
- **Store Analytics (`/analytics`):** Tracks storefront views, visitor acquisition sources (`StoreVisit`), orders, and revenue.
- **More Hub (`/more`, `MoreMenuScreen`):** Unified menu linking to Storefront Hub, Customers, Debt & Credit Book, Sales & Analytics, Coupons & Discounts, Shipping & Delivery, Reminders, Payment/Payout/Profile Settings, Help & Support, and Ondar Academy.

---

## 4. Inventory & Product Management (`/inventory`)
- **Product Creation & Editing (`AddProductFlow`, `EditProductScreen`, `/api/products/*`):**
  - Multi-image upload, selling price (`₦`), private cost price (`₦` for margin tracking), SKU, stock count, low-stock threshold, manual out-of-stock override, pre-order toggle + note, and product lifecycle status (`ACTIVE`, `DRAFT`, `ARCHIVED`).
  - **100% Vendor-Defined Categories:** Free-text category input + quick-pick chips sourced strictly from that vendor's own existing products (zero hardcoded platform category presets).
- **Multi-Option Variants (`VariantOptionsScreen`, `VariantInventoryScreen`):**
  - Supports option groups (e.g., Size, Colour) with per-variant price override, cost override, SKU, stock on hand, and atomic `stockReserved` tracking.
- **Stock Adjustments & Audit Trail (`AdjustStockScreen`, `InventoryHistoryScreen`, `/api/products/[id]/history`):**
  - Every stock change (order hold, confirmed payment, cancellation, manual adjustment) logs `beforeAvailable`, `afterAvailable`, `beforeOnHand`, `afterOnHand`, `reason`, and `actor` in `StockAudit`.
- **Dual-Mode Bulk Product Upload (`BulkUploadModal`, `/api/products/bulk`):**
  - **Quick Photos Batch Mode:** Select up to 25 product photos from phone gallery at once, auto-compressed client-side (`imageCompress.ts`), edit Name, Price (`₦`), Stock, and Category inline in real time.
  - **CSV Spreadsheet Mode:** Downloadable sample template, UTF-8 CSV parser, and row-by-row validation preview.
- **Custom Checkout Links (`CustomCheckoutModal`, `/api/custom-checkout`):**
  - Create private agreed-price checkout links (`[slug].ondar.ng/checkout?custom=token`) for negotiated Instagram/WhatsApp deals with configurable expiry.

---

## 5. Storefront Builder, Templates & Viral Launch Kit (`/storefront`, `/settings/templates`)
- **Storefront Hub (`StorefrontHub`):** Live store URL, View Store, Share Link, **Canvas & Banner Editor (`StorefrontCanvasModal`)**, Return Policy editor, and Verified Reviews manager.
- **5 Industry Storefront Templates:** Universal (`default`), Luxe Fashion, Classic Fashion, Electronics, and Food.
- **9:16 WhatsApp Status / Story Flyers & QR Launch Kit (`flyerGenerator.ts`):**
  - Client-side HTML5 Canvas `1080×1920` flyer generator with scannable QR code (zero server storage cost) for **both the Store** (`StoreShareModal`) and **each Product** (`ProductShareModal`).
- **Verified Buyer Reviews (`/api/reviews`, `/api/reviews/public`):**
  - Merchants can toggle reviews **ON/OFF** (`BusinessProfile.showReviews`), view verified buyer ratings, and post public replies.

---

## 6. Promos, Discounts & Urgency Timers (`/settings/promos`, `/api/promos/*`)
- **3 Discount Types (`PromoDiscountType`):** Percentage (`%`), Fixed Naira (`₦`), and **Free Delivery (`FREE_SHIPPING`)**.
- **2 Modes:** Manual **Promo Code** (`SAVE10`) or **Auto Flash Sale** (applied automatically at checkout with no code required).
- **Targeting & Abuse Guards (`promo.ts`):**
  - Minimum order amount (`minOrderKobo`), max total uses (`maxUses`), **1-use-per-customer** guard (checked by buyer phone/email), category-specific restriction, and product-specific restriction.
- **Live Urgency Timers & Sharing:**
  - Any active promo/flash sale with a future `expiresAt` automatically renders a sticky live countdown timer banner (`StorefrontPromoBanner`) across the storefront catalog, product pages, cart, and checkout.
  - Shareable auto-apply URLs (`https://[slug].ondar.ng?promo=CODE`) persist via `sessionStorage` into checkout.
  - Per-promo revenue analytics (`usedCount` + total `₦` sales generated).

---

## 7. Orders, Fulfillment & Inventory Holds (`/orders`, `/orders/record`, `/api/orders/*`)
- **Order Management (`/orders`, `/api/orders/list`):**
  - **All** and **Needs Attention** tabs (flagged orders, active `AWAITING_PAYMENT` orders, `TO_FULFIL` orders older than 24h), search, multi-filter drawer (order status, payment status, source, delivery type, date range), and pagination.
- **Order Detail Actions (`OrderDetailView`, `/api/orders/[id]`):**
  - **Confirm Payment Received** (from any `AWAITING_PAYMENT` state), advance fulfillment (`TO_FULFIL` → `READY_FOR_PICKUP` / `OUT_FOR_DELIVERY` → `COMPLETED`), Cancel Order (restores reserved stock), Record Refund, Private Notes, Edit Delivery details, **Persistent Order Tracking Link Reshare** (Copy + 1-tap WhatsApp), and full `OrderEvent` activity timeline.
- **Offline / Walk-in Sale Recording (`/orders/record`, `/api/orders/record`):**
  - Record cash/transfer/DM sales directly so inventory and customer CRM stay accurate.
- **Automated Hold Expiry (`holdExpiry.ts`, `/api/cron/expire-holds`):**
  - Atomically releases `stockReserved` back to available inventory when unpaid holds expire.

---

## 8. Customers CRM (`/customers`) & Debt Book (`/debts`)
- **Customers CRM (`/customers`, `/api/customers/*`, `src/lib/customers.ts`):**
  - Automatic segmentation (`VIP`, `Repeat`, `At-Risk`, `New`, `Leads`), custom tags, private merchant notes, saved delivery addresses, top 3 frequently bought items, Average Order Value (AOV), and days since last order.
  - Nigerian phone normalization (`080...` ↔ `+23480...`) to prevent duplicate buyer profiles.
  - Manual **Add / Edit / Delete Customer** for Instagram/WhatsApp leads.
  - **1-Tap CSV Export** and **WhatsApp Re-Engagement Composer** with active `?promo=CODE` link attachment.
- **Debt & Credit Book (`/debts`, `/api/debts/*`, `src/lib/debts.ts`):**
  - Record credit sales or partial deposits, set due dates, track total owed (`₦`), open records, and overdue count.
  - Log partial repayments or mark fully paid with timestamped `DebtPayment` history.
  - **1-Tap WhatsApp Reminder** pre-filled with remaining balance, item description, and merchant's bank details.

---

## 9. Merchant Settings (`/settings/*`)
- **Profile (`/settings/profile`):** Store details, logo, WhatsApp/phone, and social links (Instagram, TikTok, X/Twitter).
- **Shipping & Pickup (`/settings/shipping`, `/settings/shipping/pickup`):** Nigerian state/area dataset (`nigeriaData.ts`), statewide base rates, area overrides, free delivery options, estimated delivery windows, and post-payment-only pickup address/instructions.
- **Bank Details (`/settings/payouts`):** Re-auth-protected bank account management for direct transfers.
- **Online Payments (`/settings/payments`):** Encrypted Paystack API key storage (currently gated as *Coming Soon* while Paystack compliance/CAC is finalized).
- **Abandoned Reminders (`/settings/reminders`):** Reminder configuration.

---

## 10. Buyer-Facing Storefront Experience (`[slug].ondar.ng`)
- **Catalog (`/`):** Sticky promo countdown banner, vendor-only category filter pills, search, low-stock badges, floating WhatsApp chat, Verified Buyer Reviews section, social links, and policies link.
- **Product Page (`/p/[productSlug]`):** Multi-image gallery, variant selector, stock/pre-order status, `Product` JSON-LD, and Share / 9:16 Flyer modal.
- **Cart (`/cart`) & 4-Step Checkout (`/checkout`):** Persistent per-store cart, state/area delivery selector, promo code + `?promo=` auto-apply + automatic flash sale + free shipping, atomic 48-hour inventory hold (`POST /api/orders`), bank transfer instructions + optional Sender Name + **WhatsApp Transfer Proof Handoff** (sends receipt straight to merchant's WhatsApp).
- **Live Order Tracking (`/order/[token]`):** Real-time order status timeline, bank transfer claim (`POST /api/orders/[id]/payment-sent`), post-payment pickup address reveal, **Verified 5-Star Rating & Review submission** (unlocked when `COMPLETED`), merchant social links, and copy link.
- **Policies (`/policies`):** Store Return Policy & delivery coverage.

---

## 11. Internal Admin & Growth Portal (`/admin`)
- **Platform Overview:** Total merchants, active stores, products listed, total orders, and Platform GMV.
- **Platform Visitor Acquisition (`AdminTrafficSection`, `PlatformBeacon`, `/api/admin/traffic`, `/api/analytics/platform`):** Tracks where platform visitors come from (`7D`, `30D`, `All`) across X, Instagram, WhatsApp, TikTok, Google, Facebook, YouTube, LinkedIn, and Direct, plus top entry pages, recent arrivals log, and a **1-Click Trackable UTM Link Builder**.
- **Merchant Directory (`/api/admin/merchants/*`):** Search, filter, inspect store/payout/products/orders, 1-tap WhatsApp to merchant, and test-account cleanup.

---

## 12. Automated Test Suite (17 Suites · 61 Passing Tests)
Covers: multi-tenant scoping (`tenant-scoping.test.ts`), atomic payment transitions (`atomic-payment.test.ts`), order status state machine (`order-status-transitions.test.ts`), checkout stock/price integrity (`checkout-integrity.test.ts`), expiry race conditions (`expiry-races.test.ts`), webhook signature security (`webhook-verify-security.test.ts`), payment-sent auth (`payment-sent-auth.test.ts`), promo evaluation (`promo.test.ts`), customer scoping (`customers.test.ts`), admin auth (`admin-auth.test.ts`), custom checkout (`custom-checkout.test.ts`), phone normalization (`phone.test.ts`), integer-kobo fees (`fees.test.ts`), notifications (`notifications.test.ts`), order numbers (`order-numbers.test.ts`), traffic attribution (`traffic.test.ts`), and build baseline (`build-baseline.test.ts`).

---

## 13. Explicitly Gated / Waitlisted Items (Honest Status for Business Review)
1. **Automated Paystack Card/USSD Checkout:** Backend routes (`/api/payments/*`, `/api/webhooks/paystack`) and encrypted key storage are built, currently gated behind compliance/CAC approval; live payments today run via **Direct Bank Transfer + WhatsApp Proof**.
2. **Automated Email / WhatsApp / SMS Push Alerts:** On waitlist pending Resend / Termii API keys (notifications currently run in-app + via 1-tap WhatsApp handoff).
3. **Automated Logistics Dispatch APIs (Sendbox / Shipbubble / Terminal Africa):** Currently manual state/area shipping rates; API dispatch is planned post-traction.
4. **Custom Domains (`brand.com`):** Stores currently run on `[slug].ondar.ng` subdomains.
