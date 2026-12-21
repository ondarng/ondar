export interface InAppBrowserDetection {
  isInApp: boolean;
  hideGoogle: boolean;
  appName: string | null;
}

export function detectInAppBrowser(userAgent: string | null | undefined): InAppBrowserDetection {
  const ua = userAgent || "";
  if (!ua) return { isInApp: false, hideGoogle: false, appName: null };

  if (/Instagram/i.test(ua)) return { isInApp: true, hideGoogle: true, appName: "Instagram" };
  if (/BytedanceWebview|musical_ly/i.test(ua)) return { isInApp: true, hideGoogle: true, appName: "TikTok" };
  if (/WhatsApp/i.test(ua)) return { isInApp: true, hideGoogle: true, appName: "WhatsApp" };
  if (/FBAN|FBAV/i.test(ua)) return { isInApp: true, hideGoogle: true, appName: "Facebook" };

  // Generic WebView heuristics: show banner, keep Google visible
  const isAndroidWv = /Android/i.test(ua) && /;\s*wv\)/i.test(ua);
  const isIosWebView = /(iPhone|iPad|iPod)/i.test(ua) && !/Safari\//i.test(ua);
  if (isAndroidWv || isIosWebView) {
    return { isInApp: true, hideGoogle: false, appName: null };
  }

  return { isInApp: false, hideGoogle: false, appName: null };
}
