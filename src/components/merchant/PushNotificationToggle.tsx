"use client";

import React, { useEffect, useState } from "react";
import { BellRing, BellOff, Loader2, Smartphone } from "lucide-react";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushNotificationToggle() {
  const [status, setStatus] = useState<
    "loading" | "unsupported" | "ios_install_required" | "denied" | "unsubscribed" | "subscribed" | "not_configured"
  >("loading");
  const [vapidPublicKey, setVapidPublicKey] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function checkState() {
      if (typeof window === "undefined") return;

      const ua = navigator.userAgent || "";
      const isIOS = /iPad|iPhone|iPod/.test(ua);
      const isStandalone =
        window.matchMedia?.("(display-mode: standalone)")?.matches ||
        (navigator as unknown as { standalone?: boolean }).standalone === true;

      if (isIOS && !isStandalone) {
        if (!cancelled) setStatus("ios_install_required");
        return;
      }

      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        if (!cancelled) setStatus("unsupported");
        return;
      }

      if (Notification.permission === "denied") {
        if (!cancelled) setStatus("denied");
        return;
      }

      try {
        const res = await fetch("/api/push/subscribe");
        const data = await res.json().catch(() => ({}));
        const key = typeof data?.vapidPublicKey === "string" ? data.vapidPublicKey : null;
        if (!cancelled) setVapidPublicKey(key);

        if (!key) {
          if (!cancelled) setStatus("not_configured");
          return;
        }

        const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        const existingSub = await reg.pushManager.getSubscription();
        if (!cancelled) {
          setStatus(existingSub ? "subscribed" : "unsubscribed");
        }
      } catch {
        if (!cancelled) setStatus("unsubscribed");
      }
    }

    checkState();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleEnable = async () => {
    if (!vapidPublicKey || isBusy) return;
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(permission === "denied" ? "denied" : "unsubscribed");
        return;
      }

      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
      }

      const json = sub.toJSON();
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: sub.endpoint,
          keys: {
            p256dh: json.keys?.p256dh,
            auth: json.keys?.auth,
          },
        }),
      });

      if (!res.ok) {
        throw new Error("Could not save notification subscription.");
      }

      setStatus("subscribed");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to enable push alerts.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleDisable = async () => {
    if (isBusy) return;
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      const endpoint = sub?.endpoint;
      if (sub) {
        await sub.unsubscribe();
      }
      await fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });
      setStatus("unsubscribed");
    } catch {
      setErrorMsg("Could not turn off push alerts.");
    } finally {
      setIsBusy(false);
    }
  };

  if (status === "loading" || status === "unsupported" || status === "not_configured") {
    return null;
  }

  if (status === "ios_install_required") {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 flex items-start gap-2.5">
        <Smartphone className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-bold text-amber-900">Get instant iPhone order alerts</p>
          <p className="text-[11px] text-amber-800 mt-0.5 leading-snug">
            Tap Safari&apos;s <span className="font-bold">Share</span> icon and choose{" "}
            <span className="font-bold">Add to Home Screen</span>, then open Ondar from your Home Screen to turn on push notifications.
          </p>
        </div>
      </div>
    );
  }

  if (status === "denied") {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3 flex items-start gap-2.5">
        <BellOff className="w-4 h-4 text-neutral-500 flex-shrink-0 mt-0.5" />
        <p className="text-[11px] text-neutral-600 leading-snug">
          Push notifications are blocked in your browser/phone settings. Allow notifications for Ondar in Settings to get instant order alerts.
        </p>
      </div>
    );
  }

  if (status === "subscribed") {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <BellRing className="w-4 h-4 text-[#00A859] flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-neutral-900">Push alerts active</p>
            <p className="text-[11px] text-neutral-600 truncate">Instant order & transfer alerts on this device</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDisable}
          disabled={isBusy}
          className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-neutral-600 bg-white border border-neutral-200 hover:bg-neutral-50 disabled:opacity-50 flex-shrink-0 cursor-pointer"
        >
          {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Turn off"}
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#00A859]/25 bg-[#E8F8EF]/70 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <BellRing className="w-4 h-4 text-[#00A859] flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-neutral-900">Instant Order Alerts</p>
            <p className="text-[11px] text-neutral-600 truncate">Get notified the second a buyer pays</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleEnable}
          disabled={isBusy}
          className="px-3 py-1.5 rounded-xl text-[11px] font-extrabold text-white bg-[#00A859] hover:bg-[#00944E] disabled:opacity-50 flex-shrink-0 cursor-pointer"
        >
          {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Enable"}
        </button>
      </div>
      {errorMsg && <p className="text-[11px] text-red-600 font-medium">{errorMsg}</p>}
    </div>
  );
}
