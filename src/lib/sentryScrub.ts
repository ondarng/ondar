const SENSITIVE_KEYS = new Set([
  "phone",
  "customerphone",
  "whatsappnumber",
  "address",
  "deliveryaddress",
  "accountnumber",
  "bankcode",
  "password",
  "passwordhash",
  "token",
  "authorization",
  "cookie",
  "body",
]);

function scrubText(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/\b(?:\+?234|0)[789]\d{9}\b/g, "[phone]")
    .replace(/\b\d{10}\b/g, "[account]");
}

function scrubUrl(rawUrl: string): string {
  const qIdx = rawUrl.indexOf("?");
  const base = qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl;
  return scrubText(base);
}

function redactObject(obj: unknown): unknown {
  if (!obj || typeof obj !== "object") {
    return typeof obj === "string" ? scrubText(obj) : obj;
  }
  if (Array.isArray(obj)) return obj.map(redactObject);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(k.toLowerCase())) {
      out[k] = "[Filtered]";
    } else if (k.toLowerCase() === "url" && typeof v === "string") {
      out[k] = scrubUrl(v);
    } else if (v && typeof v === "object") {
      out[k] = redactObject(v);
    } else if (typeof v === "string") {
      out[k] = scrubText(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function scrubBreadcrumb<T extends { message?: string; data?: any }>(
  breadcrumb: T
): T {
  if (breadcrumb.message) {
    breadcrumb.message = scrubText(breadcrumb.message);
  }
  if (breadcrumb.data) {
    breadcrumb.data = redactObject(breadcrumb.data);
  }
  return breadcrumb;
}

export function scrubSentryEvent<
  T extends {
    message?: string;
    exception?: { values?: Array<{ value?: string }> };
    request?: any;
    extra?: any;
    contexts?: any;
    breadcrumbs?: any[];
  }
>(event: T): T {
  if (event.message) {
    event.message = scrubText(event.message);
  }
  if (event.exception?.values) {
    for (const ex of event.exception.values) {
      if (ex.value) ex.value = scrubText(ex.value);
    }
  }
  if (event.request) {
    delete event.request.data;
    delete event.request.headers;
    delete event.request.cookies;
    delete event.request.query_string;
    if (typeof event.request.url === "string") {
      event.request.url = scrubUrl(event.request.url);
    }
  }
  if (event.extra) {
    event.extra = redactObject(event.extra);
  }
  if (event.contexts) {
    event.contexts = redactObject(event.contexts);
  }
  if (Array.isArray(event.breadcrumbs)) {
    event.breadcrumbs = event.breadcrumbs.map((b) => scrubBreadcrumb({ ...b }));
  }
  return event;
}
