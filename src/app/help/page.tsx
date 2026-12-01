import React from "react";
import type { Metadata } from "next";
import { HelpCenterClient } from "@/components/help/HelpCenterClient";

export const metadata: Metadata = {
  title: "Help Center | Ondar",
  description: "Guides and troubleshooting articles for creating your Ondar shop, logging in, taking bank transfers, and managing orders.",
};

export default async function HelpPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const { topic } = await searchParams;
  return <HelpCenterClient initialTopic={topic} />;
}
