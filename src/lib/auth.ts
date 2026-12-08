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

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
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
