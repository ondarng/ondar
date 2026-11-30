"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function PlatformBeacon() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin") || pathname.startsWith("/api")) {
      return;
    }

    try {
      const utmSource = searchParams.get("utm_source") || "";
      const utmMedium = searchParams.get("utm_medium") || "";
      const utmCampaign = searchParams.get("utm_campaign") || "";

      // Deduplicate per path + UTM signature within the same browser tab session
      const sessionKey = `ondar_pv_${pathname}_${utmSource}_${utmCampaign}`;
      try {
        if (sessionStorage.getItem(sessionKey)) return;
        sessionStorage.setItem(sessionKey, "1");
      } catch {
        // Ignore sessionStorage errors
      }

      const STORAGE_KEY = "ondar_vid_v1";
      let visitorId = "";
      try {
        visitorId = localStorage.getItem(STORAGE_KEY) || "";
        if (!visitorId) {
          visitorId = `v_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
          localStorage.setItem(STORAGE_KEY, visitorId);
        }
      } catch {
        visitorId = `v_temp_${Math.random().toString(36).substring(2, 9)}`;
      }

      const payload = JSON.stringify({
        path: pathname,
        referrer: typeof document !== "undefined" ? document.referrer : "",
        visitorId,
        utmSource: utmSource || null,
        utmMedium: utmMedium || null,
        utmCampaign: utmCampaign || null,
      });

      if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
        const blob = new Blob([payload], { type: "application/json" });
        if (navigator.sendBeacon("/api/analytics/platform", blob)) return;
      }

      fetch("/api/analytics/platform", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Never break navigation
    }
  }, [pathname, searchParams]);

  return null;
}
