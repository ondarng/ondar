import { createHmac, timingSafeEqual } from "crypto";

const CLAIM_VERSION = "claim_v1";

function getClaimSecret(): string {
  const secret = process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD;
  if (secret && secret.length >= 16) {
    return createHmac("sha256", secret).update("ondar_store_claim_salt_2026").digest("hex");
  }
  if (process.env.DATABASE_URL) {
    return createHmac("sha256", process.env.DATABASE_URL)
      .update("ondar_store_claim_salt_2026")
      .digest("hex");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET or ADMIN_PASSWORD must be configured in production.");
  }
  return createHmac("sha256", "ondar_dev_claim_secret_2026")
    .update("ondar_store_claim_salt_2026")
    .digest("hex");
}

function signPayload(payload: string): string {
  return createHmac("sha256", getClaimSecret()).update(payload).digest("base64url");
}

function getEmailFingerprint(email: string): string {
  return createHmac("sha256", getClaimSecret())
    .update(`email:${email.toLowerCase().trim()}`)
    .digest("hex")
    .slice(0, 16);
}

export function createStoreClaimToken(
  merchantId: string,
  currentEmail: string,
  ttlDays = 14
): string {
  const expiresAt = Math.floor(Date.now() / 1000) + ttlDays * 24 * 60 * 60;
  const emailFp = getEmailFingerprint(currentEmail);
  const payload = `${CLAIM_VERSION}.${merchantId}.${expiresAt}.${emailFp}`;
  const sig = signPayload(payload);
  return `${payload}.${sig}`;
}

export function extractClaimMerchantId(token: string): string | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.trim().split(".");
  if (parts.length !== 5) return null;
  const [version, merchantId, expiresAtValue, emailFp, sig] = parts;
  if (version !== CLAIM_VERSION || !merchantId || !emailFp || !sig) return null;

  const expiresAt = Number(expiresAtValue);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) {
    return null;
  }

  const payload = `${version}.${merchantId}.${expiresAt}.${emailFp}`;
  const expected = Buffer.from(signPayload(payload), "utf8");
  const received = Buffer.from(sig, "utf8");
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return null;
  }

  return merchantId;
}

export function verifyStoreClaimToken(
  token: string,
  currentEmail: string
): { merchantId: string } | null {
  const merchantId = extractClaimMerchantId(token);
  if (!merchantId) return null;

  const parts = token.trim().split(".");
  const emailFp = parts[3];
  const expectedFp = Buffer.from(getEmailFingerprint(currentEmail), "utf8");
  const receivedFp = Buffer.from(emailFp, "utf8");
  if (expectedFp.length !== receivedFp.length || !timingSafeEqual(expectedFp, receivedFp)) {
    return null;
  }

  return { merchantId };
}
