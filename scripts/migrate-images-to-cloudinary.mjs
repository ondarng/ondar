import fs from "fs";
import path from "path";
import crypto from "crypto";
import { PrismaClient } from "@prisma/client";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.local"));
loadEnvFile(path.resolve(process.cwd(), ".env"));

const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

if (!cloudName || !apiKey || !apiSecret) {
  console.error("Missing CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, or CLOUDINARY_API_SECRET.");
  process.exit(1);
}

const DATA_IMAGE_RE = /^data:image\/(?:png|jpe?g|webp|gif);base64,/i;

function optimizeUrl(url) {
  if (!url.includes("res.cloudinary.com") || url.includes("/upload/f_auto,q_auto/")) {
    return url;
  }
  return url.replace("/image/upload/", "/image/upload/f_auto,q_auto/");
}

async function uploadToCloudinary(dataUrl, folder) {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const fullFolder = `ondar/${folder}`;
  const signaturePayload = `folder=${fullFolder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash("sha1").update(signaturePayload).digest("hex");

  const form = new FormData();
  form.append("file", dataUrl);
  form.append("api_key", apiKey);
  form.append("timestamp", timestamp);
  form.append("folder", fullFolder);
  form.append("signature", signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    { method: "POST", body: form }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Cloudinary upload failed (${res.status}): ${errText.slice(0, 180)}`);
  }

  const json = await res.json();
  if (!json?.secure_url) throw new Error("Missing secure_url from Cloudinary.");
  return optimizeUrl(json.secure_url);
}

const prisma = new PrismaClient();

async function main() {
  let migrated = 0;
  let failed = 0;

  // 1. ProductImage rows
  const productImages = await prisma.productImage.findMany({
    where: { url: { startsWith: "data:image/" } },
    select: { id: true, url: true },
  });
  console.log(`Found ${productImages.length} ProductImage base64 rows.`);

  for (const img of productImages) {
    if (!DATA_IMAGE_RE.test(img.url)) continue;
    try {
      const url = await uploadToCloudinary(img.url, "products");
      await prisma.productImage.update({ where: { id: img.id }, data: { url } });
      migrated++;
    } catch (err) {
      failed++;
      console.error(`ProductImage ${img.id} failed:`, err.message);
    }
  }

  // 2. ProductVariant rows
  const variantImages = await prisma.productVariant.findMany({
    where: { imageUrl: { startsWith: "data:image/" } },
    select: { id: true, imageUrl: true },
  });
  console.log(`Found ${variantImages.length} ProductVariant base64 rows.`);

  for (const v of variantImages) {
    if (!v.imageUrl || !DATA_IMAGE_RE.test(v.imageUrl)) continue;
    try {
      const imageUrl = await uploadToCloudinary(v.imageUrl, "variants");
      await prisma.productVariant.update({ where: { id: v.id }, data: { imageUrl } });
      migrated++;
    } catch (err) {
      failed++;
      console.error(`ProductVariant ${v.id} failed:`, err.message);
    }
  }

  // 3. BusinessProfile logos & banners
  const profiles = await prisma.businessProfile.findMany({
    where: {
      OR: [
        { logoUrl: { startsWith: "data:image/" } },
        { bannerImageUrl: { startsWith: "data:image/" } },
      ],
    },
    select: { id: true, slug: true, logoUrl: true, bannerImageUrl: true },
  });
  console.log(`Found ${profiles.length} BusinessProfile rows with base64 logo/banner.`);

  for (const p of profiles) {
    const updateData = {};
    if (p.logoUrl && DATA_IMAGE_RE.test(p.logoUrl)) {
      try {
        updateData.logoUrl = await uploadToCloudinary(p.logoUrl, "logos");
        migrated++;
      } catch (err) {
        failed++;
        console.error(`Logo for ${p.slug} failed:`, err.message);
      }
    }
    if (p.bannerImageUrl && DATA_IMAGE_RE.test(p.bannerImageUrl)) {
      try {
        updateData.bannerImageUrl = await uploadToCloudinary(p.bannerImageUrl, "banners");
        migrated++;
      } catch (err) {
        failed++;
        console.error(`Banner for ${p.slug} failed:`, err.message);
      }
    }
    if (Object.keys(updateData).length > 0) {
      await prisma.businessProfile.update({ where: { id: p.id }, data: updateData });
    }
  }

  console.log(`Migration complete. Migrated: ${migrated}, Failed: ${failed}`);
}

main()
  .catch((err) => {
    console.error("Migration error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
