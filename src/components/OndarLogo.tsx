import React from "react";
import Image from "next/image";

export function OndarLogo({ className = "h-8" }: { className?: string }) {
  return (
    <div className={`relative inline-flex items-center select-none ${className}`}>
      {/* Festive Santa Cap */}
      <svg
        aria-hidden="true"
        viewBox="0 0 36 28"
        className="pointer-events-none absolute -top-2.5 -left-2 w-7 h-6 -rotate-12 drop-shadow-xs"
        fill="none"
      >
        <path
          d="M6 21C7 10 15 4 27 5C23 9 22 14 23 21H6Z"
          fill="#DC2626"
        />
        <rect x="4" y="19" width="21" height="5" rx="2.5" fill="#FFFFFF" />
        <circle cx="29" cy="6" r="3.5" fill="#FFFFFF" />
      </svg>
      <Image
        src="/ondar-logo.png"
        alt="Ondar"
        width={140}
        height={38}
        className="h-8 w-auto object-contain"
        priority
      />
    </div>
  );
}
