import React from "react";
import type { Metadata } from "next";
import { AcademyClient } from "@/components/academy/AcademyClient";

export const metadata: Metadata = {
  title: "Ondar Academy — Practical Playbooks for Nigerian Online Sellers",
  description:
    "Free 2-minute lessons on storefront setup, product photography, WhatsApp Status selling, delivery pricing, flash sales, and customer retention.",
};

export default function AcademyPage() {
  return <AcademyClient />;
}
