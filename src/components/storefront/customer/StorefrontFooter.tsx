"use client";

import React from "react";
import Link from "next/link";
import { InstagramIcon, TikTokIcon } from "../StorefrontSocialLinks";
import { XIcon } from "@/components/icons/XIcon";

interface StorefrontFooterProps {
  businessName: string;
  storeSlug?: string;
  whatsappNumber?: string;
  phoneNumber?: string;
  instagram?: string | null;
  tiktok?: string | null;
  twitter?: string | null;
  city?: string;
  state?: string;
  address?: string;
  returnPolicy?: string | null;
}

function cleanSocialUrl(raw: string | null | undefined, platform: "instagram" | "tiktok" | "twitter") {
  if (!raw || !raw.trim()) return null;
  let handle = raw.trim();
  if (platform === "instagram") {
    handle = handle.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "");
  } else if (platform === "tiktok") {
    handle = handle.replace(/^https?:\/\/(www\.)?tiktok\.com\/@?/i, "");
  } else {
    handle = handle.replace(/^https?:\/\/(www\.)?(twitter|x)\.com\//i, "");
  }
  handle = handle.replace(/^@+/, "").replace(/[/?#].*$/, "").trim();
  if (!handle) return null;
  if (platform === "instagram") return { handle: `@${handle}`, url: `https://instagram.com/${handle}` };
  if (platform === "tiktok") return { handle: `@${handle}`, url: `https://tiktok.com/@${handle}` };
  return { handle: `@${handle}`, url: `https://x.com/${handle}` };
}

export function StorefrontFooter({
  businessName,
  storeSlug,
  instagram,
  tiktok,
  twitter,
}: StorefrontFooterProps) {
  const ig = cleanSocialUrl(instagram, "instagram");
  const tt = cleanSocialUrl(tiktok, "tiktok");
  const tw = cleanSocialUrl(twitter, "twitter");

  return (
    <footer className="border-t border-neutral-100 bg-[#FAF9F6] px-4 sm:px-6 py-6 text-xs text-neutral-500">
      <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-neutral-800">{businessName}</span>
          {storeSlug ? (
            <>
              <span className="text-neutral-300">·</span>
              <Link
                href={`/s/${storeSlug}/policies`}
                className="min-h-[44px] inline-flex items-center text-neutral-700 font-medium hover:text-neutral-950 hover:underline"
              >
                Store policy
              </Link>
            </>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {ig && (
            <a
              href={ig.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Instagram ${ig.handle}`}
              className="w-11 h-11 rounded-full border border-neutral-200 bg-white hover:bg-neutral-50 flex items-center justify-center text-neutral-700 hover:text-neutral-950 transition-colors"
            >
              <InstagramIcon className="w-4 h-4" />
            </a>
          )}
          {tt && (
            <a
              href={tt.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`TikTok ${tt.handle}`}
              className="w-11 h-11 rounded-full border border-neutral-200 bg-white hover:bg-neutral-50 flex items-center justify-center text-neutral-700 hover:text-neutral-950 transition-colors"
            >
              <TikTokIcon className="w-4 h-4" />
            </a>
          )}
          {tw && (
            <a
              href={tw.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`X ${tw.handle}`}
              className="w-11 h-11 rounded-full border border-neutral-200 bg-white hover:bg-neutral-50 flex items-center justify-center text-neutral-700 hover:text-neutral-950 transition-colors"
            >
              <XIcon className="w-3.5 h-3.5" />
            </a>
          )}
          {(ig || tt || tw) && <span className="text-neutral-300 mx-1">·</span>}
          <span>
            Powered by <strong className="text-neutral-800">Ondar</strong>
          </span>
        </div>
      </div>
    </footer>
  );
}
