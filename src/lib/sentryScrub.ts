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
]);

function redactObject(obj: unknown): unknown {
  if (!obj || typeof obj !== "object") return obj;
  if (Array.isArray(obj)) return obj.map(redactObject);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(k.toLowerCase())) {
      out[k] = "[Filtered]";
    } else if (v && typeof v === "object") {
      out[k] = redactObject(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function scrubSentryEvent<T extends { request?: any; extra?: any; contexts?: any }>(
  event: T
): T {
  if (event.request) {
    delete event.request.data;
    delete event.request.headers;
    delete event.request.cookies;
  }
  if (event.extra) {
    event.extra = redactObject(event.extra);
  }
  if (event.contexts) {
    event.contexts = redactObject(event.contexts);
  }
  return event;
}
