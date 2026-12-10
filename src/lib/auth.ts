import bcrypt from "bcryptjs";
import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { prisma } from "@/lib/prisma";

const SESSION_COOKIE_NAME = "ondar_session";
const SESSION_MAX_AGE = 30 * 24 * 60 * 60; // 30 days in seconds
const SESSION_VERSION = "v1";

function getSessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (secret && Buffer.byteLength(secret, "utf8") >= 32) {
    return secret;
  }
  if (secret) {
    return createHmac("sha256", secret).update("ondar_session_salt_2026").digest("hex");
  }
  if (process.env.DATABASE_URL) {
    return createHmac("sha256", process.env.DATABASE_URL)
      .update("ondar_session_key_production_guarantee_2026")
      .digest("hex");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be configured in production.");
  }
  return createHmac("sha256", "ondar_merchant_auth_secret_dev_only_2026")
    .update("ondar_session_key_production_guarantee_2026")
    .digest("hex");
}

function signSessionPayload(payload: string) {
  return createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
}

export function createSessionToken(merchantId: string) {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  const payload = `${SESSION_VERSION}.${merchantId}.${expiresAt}`;
  return `${payload}.${signSessionPayload(payload)}`;
}

function readMerchantIdFromSession(token: string) {
  const [version, merchantId, expiresAtValue, signature, ...extra] = token.split(".");
  if (extra.length > 0 || version !== SESSION_VERSION || !merchantId || !signature) {
    return null;
  }

  const expiresAt = Number(expiresAtValue);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) {
    return null;
  }

  const payload = `${version}.${merchantId}.${expiresAt}`;
  const expectedSignature = signSessionPayload(payload);
  const expected = Buffer.from(expectedSignature, "utf8");
  const received = Buffer.from(signature, "utf8");
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return null;
  }

  return merchantId;
}

function getPasswordFingerprint(passwordHash: string | null) {
  return createHmac("sha256", getSessionSecret())
    .update(passwordHash || "no-password-hash")
    .digest("hex")
    .slice(0, 16);
}

export function createPasswordResetToken(merchantId: string, passwordHash: string | null) {
  const expiresAt = Math.floor(Date.now() / 1000) + 30 * 60; // 30 minutes
  const fingerprint = getPasswordFingerprint(passwordHash);
  const payload = `reset_v1.${merchantId}.${expiresAt}.${fingerprint}`;
  const sig = signSessionPayload(payload);
  return `${payload}.${sig}`;
}

export function verifyPasswordResetToken(token: string, currentPasswordHash: string | null) {
  const parts = token.split(".");
  if (parts.length !== 5) return null;
  const [version, merchantId, expiresAtValue, fingerprint, signature] = parts;
  if (version !== "reset_v1" || !merchantId || !fingerprint || !signature) {
    return null;
  }

  const expiresAt = Number(expiresAtValue);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) {
    return null;
  }

  const expectedFingerprint = getPasswordFingerprint(currentPasswordHash);
  if (fingerprint !== expectedFingerprint) {
    return null;
  }

  const payload = `${version}.${merchantId}.${expiresAt}.${fingerprint}`;
  const expectedSig = signSessionPayload(payload);
  const expected = Buffer.from(expectedSig, "utf8");
  const received = Buffer.from(signature, "utf8");
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return null;
  }

  return merchantId;
}

export function decodeResetTokenMerchantId(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 5 || parts[0] !== "reset_v1" || !parts[1]) return null;
  return parts[1];
}

export function createEmailOtpToken(email: string, passwordHash: string, code: string): string {
  const expiresAt = Math.floor(Date.now() / 1000) + 10 * 60; // 10 minutes
  const codeHash = createHmac("sha256", getSessionSecret())
    .update(`otp:${email.toLowerCase().trim()}:${code.trim()}`)
    .digest("hex");
  const payloadObj = {
    v: "otp_v1",
    email: email.toLowerCase().trim(),
    passwordHash,
    codeHash,
    exp: expiresAt,
  };
  const payload = Buffer.from(JSON.stringify(payloadObj), "utf8").toString("base64url");
  const sig = signSessionPayload(payload);
  return `${payload}.${sig}`;
}

export function verifyEmailOtpToken(
  token: string,
  code: string
): { email: string; passwordHash: string } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = signSessionPayload(payload);
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  const receivedBuf = Buffer.from(sig, "utf8");
  if (expectedBuf.length !== receivedBuf.length || !timingSafeEqual(expectedBuf, receivedBuf)) {
    return null;
  }

  let parsed: { v?: string; email?: string; passwordHash?: string; codeHash?: string; exp?: number };
  try {
    parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  if (
    parsed.v !== "otp_v1" ||
    !parsed.email ||
    !parsed.passwordHash ||
    !parsed.codeHash ||
    !Number.isSafeInteger(parsed.exp) ||
    (parsed.exp as number) <= Math.floor(Date.now() / 1000)
  ) {
    return null;
  }

  const candidateCodeHash = createHmac("sha256", getSessionSecret())
    .update(`otp:${parsed.email}:${code.trim()}`)
    .digest("hex");
  const a = Buffer.from(parsed.codeHash, "utf8");
  const b = Buffer.from(candidateCodeHash, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return null;
  }

  return { email: parsed.email, passwordHash: parsed.passwordHash };
}

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function createPayoutOtpToken(merchantId: string, email: string, code: string): string {
  const expiresAt = Math.floor(Date.now() / 1000) + 10 * 60; // 10 minutes
  const cleanEmail = email.toLowerCase().trim();
  const codeHash = createHmac("sha256", getSessionSecret())
    .update(`payout_otp:${merchantId}:${cleanEmail}:${code.trim()}`)
    .digest("hex");
  const payloadObj = {
    v: "payout_otp_v1",
    merchantId,
    email: cleanEmail,
    codeHash,
    exp: expiresAt,
  };
  const payload = Buffer.from(JSON.stringify(payloadObj), "utf8").toString("base64url");
  const sig = signSessionPayload(payload);
  return `${payload}.${sig}`;
}

export function verifyPayoutOtpToken(
  token: string,
  merchantId: string,
  code: string
): { merchantId: string; email: string } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = signSessionPayload(payload);
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  const receivedBuf = Buffer.from(sig, "utf8");
  if (expectedBuf.length !== receivedBuf.length || !timingSafeEqual(expectedBuf, receivedBuf)) {
    return null;
  }

  let parsed: {
    v?: string;
    merchantId?: string;
    email?: string;
    codeHash?: string;
    exp?: number;
  };
  try {
    parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  if (
    parsed.v !== "payout_otp_v1" ||
    parsed.merchantId !== merchantId ||
    !parsed.email ||
    !parsed.codeHash ||
    !Number.isSafeInteger(parsed.exp) ||
    (parsed.exp as number) <= Math.floor(Date.now() / 1000)
  ) {
    return null;
  }

  const candidateCodeHash = createHmac("sha256", getSessionSecret())
    .update(`payout_otp:${merchantId}:${parsed.email}:${code.trim()}`)
    .digest("hex");
  const a = Buffer.from(parsed.codeHash, "utf8");
  const b = Buffer.from(candidateCodeHash, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return null;
  }

  return { merchantId: parsed.merchantId, email: parsed.email };
}

export function hashPayoutReauthProof(proof: string): string {
  return createHmac("sha256", getSessionSecret())
    .update(`payout_proof:${proof.trim()}`)
    .digest("hex");
}

export async function setSessionCookie(merchantId: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, createSessionToken(merchantId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Deduplicated per-request merchant resolver.
 * Multiple layout/page calls within a single render pass share the same database query.
 */
export const getCurrentMerchant = cache(async () => {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);
    if (!sessionCookie || !sessionCookie.value) {
      return null;
    }

    const merchantId = readMerchantIdFromSession(sessionCookie.value);
    if (!merchantId) {
      return null;
    }

    const merchant = await prisma.merchant.findUnique({
      where: { id: merchantId },
      include: {
        businessProfile: true,
        payoutAccount: true,
      },
    });

    return merchant;
  } catch {
    return null;
  }
});
