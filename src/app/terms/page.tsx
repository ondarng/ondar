{/* DRAFT for lawyer review */}
import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { OndarLogo } from "@/components/OndarLogo";
import { CONFIG } from "@/lib/config";

export const metadata = {
  title: "Terms of Service | Ondar",
  description: "Terms and conditions for merchants and customers using Ondar.",
};

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#FDFDFD] text-neutral-900 px-6 py-10 antialiased selection:bg-[#00A859]/20 selection:text-[#00A859]">
      <div className="max-w-3xl mx-auto">
        <header className="flex items-center justify-between pb-8 border-b border-neutral-100">
          <OndarLogo />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-600 hover:text-neutral-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </Link>
        </header>

        <article className="prose prose-neutral max-w-none mt-8 text-[15px] leading-relaxed">
          <h1 className="text-3xl font-black tracking-tight text-neutral-900 mb-2">
            Terms of Service
          </h1>
          <p className="text-xs text-neutral-500 mb-8">Last updated: December 2026</p>

          <section className="mb-8">
            <h2 className="text-lg font-bold text-neutral-900 mb-3">1. Agreement to Terms</h2>
            <p className="text-neutral-600 leading-relaxed">
              Welcome to Ondar (&ldquo;Ondar&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;, or &ldquo;our&rdquo;), an e-commerce software platform operated in Nigeria that provides merchants with storefront infrastructure, product cataloging, inventory tracking, and order-recording tools. By creating an account, browsing, or utilizing any of our services, you confirm that you are at least 18 years of age and agree to be bound by these Terms of Service.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-lg font-bold text-neutral-900 mb-3">2. Eligibility &amp; Age Requirements</h2>
            <p className="text-neutral-600 leading-relaxed">
              Ondar is intended strictly for individuals who are 18 years of age or older and possess the legal capacity to enter into binding agreements under the laws of the Federal Republic of Nigeria. Minors under the age of 18 are prohibited from registering merchant accounts or administering storefronts on the platform.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-lg font-bold text-neutral-900 mb-3">3. Merchant Accounts &amp; Direct Settlement</h2>
            <p className="text-neutral-600 leading-relaxed">
              Ondar does not hold, pool, or pay out funds on behalf of merchants. To receive customer payments, merchants display their own Nigerian bank account details at checkout for direct buyer-to-merchant bank transfers. Merchants are solely responsible for ensuring that all account information, product descriptions, pricing, and tax obligations are accurate and compliant with applicable laws.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-lg font-bold text-neutral-900 mb-3">4. Payment Handling &amp; Role of Ondar</h2>
            <p className="text-neutral-600 leading-relaxed">
              Ondar is strictly a storefront, checkout-orchestration, and order-recording software platform. Ondar is not a payment aggregator, bank, escrow agent, or seller of record, and Ondar does not collect, hold, split, or settle customer order funds or take any percentage commission from merchant sales.
            </p>
            <p className="text-neutral-600 leading-relaxed mt-3">
              For bank transfers, payments occur directly between the buyer&rsquo;s bank and the merchant&rsquo;s bank, while Ondar records the order and temporary stock hold. Online card checkout is currently disabled by default; if enabled in the future, it will operate through a licensed payment processor (Paystack) using merchant payout subaccounts with zero platform commission from Ondar.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-lg font-bold text-neutral-900 mb-3">5. Subscription, Free Trial &amp; Grace Period</h2>
            <p className="text-neutral-600 leading-relaxed">
              Every new merchant receives a <strong>{CONFIG.TRIAL_DAYS}-day free trial</strong> with no card required. After the trial, the founding-member subscription is <strong>₦{CONFIG.FOUNDING_PRICE_NAIRA.toLocaleString("en-NG")} per month</strong> (locked for {CONFIG.FOUNDING_LOCK_MONTHS} months for founding members), payable by bank transfer.
            </p>
            <p className="text-neutral-600 leading-relaxed mt-3">
              If your trial or paid period ends without renewal, your store remains live during a <strong>{CONFIG.GRACE_DAYS}-day grace period</strong>. If your subscription remains unpaid after the grace period, new customer orders on your storefront are paused until payment is renewed, while you retain full access to log in, view your dashboard, manage existing orders, and export your data.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-lg font-bold text-neutral-900 mb-3">6. Cancellation</h2>
            <p className="text-neutral-600 leading-relaxed">
              You may cancel your subscription at any time with no lock-in or cancellation penalty. Your storefront and exported records remain accessible through the end of your current paid period and grace window.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-lg font-bold text-neutral-900 mb-3">7. Prohibited Items &amp; Activities</h2>
            <p className="text-neutral-600 leading-relaxed">
              Merchants may not list, advertise, or sell any illegal, fraudulent, infringing, counterfeit, or harmful goods, including weapons, narcotics, unapproved pharmaceuticals, or age-restricted items prohibited by Nigerian regulation. Ondar reserves the right to suspend or terminate accounts in violation of this section.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-lg font-bold text-neutral-900 mb-3">8. Order Fulfilment, Refunds &amp; Disputes</h2>
            <p className="text-neutral-600 leading-relaxed">
              Each merchant is the independent seller of record and is directly responsible for fulfilling customer orders, delivering items in the condition described, issuing refunds, and responding to payment disputes or chargebacks under their store&rsquo;s published Return Policy. Ondar facilitates order recording and inventory holding, does not store or ship merchandise, and may provide timestamped order audit logs to assist merchants and payment partners in resolving disputes.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-lg font-bold text-neutral-900 mb-3">9. Service Availability &amp; Limitation of Liability</h2>
            <p className="text-neutral-600 leading-relaxed">
              Ondar is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis. While we work to keep the platform reliable, we do not guarantee uninterrupted or error-free operation and may perform maintenance or updates from time to time. To the maximum extent permitted by law, Ondar shall not be liable for any indirect, incidental, special, or consequential damages, or loss of profits or data, arising out of your use of the platform, and our total aggregate liability shall not exceed the subscription fees you paid to Ondar in the three (3) months preceding the claim.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-lg font-bold text-neutral-900 mb-3">10. Governing Law &amp; Changes to Terms</h2>
            <p className="text-neutral-600 leading-relaxed">
              These Terms are governed by the laws of the <strong>Federal Republic of Nigeria</strong>. We may update these Terms from time to time; when we make material changes, we will update the date at the top of this page and notify active merchants by email or in-app notice.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-lg font-bold text-neutral-900 mb-3">11. Contact &amp; Inquiries</h2>
            <p className="text-neutral-600 leading-relaxed">
              If you have any questions regarding these Terms, please reach out to us at{" "}
              <a href="mailto:support@ondar.ng" className="text-[#00A859] font-medium underline">
                support@ondar.ng
              </a>
              .
            </p>
          </section>
        </article>

        <footer className="mt-12 pt-6 border-t border-neutral-100 text-center text-xs text-neutral-400">
          &copy; {new Date().getFullYear()} Ondar. All rights reserved.
        </footer>
      </div>
    </main>
  );
}
