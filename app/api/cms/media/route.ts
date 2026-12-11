import { NextResponse } from "next/server";
import sharp from "sharp";
import { readCmsBinaryFile } from "@/lib/serverCmsMedia";

const ALLOWED_WIDTHS = [64, 96, 128, 192, 256, 320, 480, 640, 960, 1280];

function snapWidth(raw: number): number | null {
  if (!Number.isFinite(raw) || raw <= 0) return null;
  for (const w of ALLOWED_WIDTHS) {
    if (raw <= w) return w;
  }
  return 1280;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawPath = (searchParams.get("path") || "").trim();
  const rawW = Number(searchParams.get("w") || "0");
  const rawQ = Number(searchParams.get("q") || "0");

  // Strictly scope reads to public/images/
  const normalized = rawPath.startsWith("/images/")
    ? `public${rawPath}`
    : rawPath.startsWith("images/")
    ? `public/${rawPath}`
    : rawPath;

  if (
    !normalized.startsWith("public/images/") ||
    normalized.includes("..") ||
    normalized.includes("\\")
  ) {
    return NextResponse.json({ error: "Invalid media path." }, { status: 400 });
  }

  const isQrAsset = /^public\/images\/fonepay-qr\./i.test(normalized);
  const isMutableAsset =
    isQrAsset ||
    /^public\/images\/(brand-logo|hero-banner)\./i.test(normalized);

  const file = await readCmsBinaryFile(normalized, {
    preferLocal: !isMutableAsset,
  });
  if (!file) {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }

  const targetWidth = snapWidth(rawW);
  const targetQuality =
    Number.isFinite(rawQ) && rawQ >= 40 && rawQ <= 95 ? Math.round(rawQ) : 74;

  let outputBuffer = file.buffer;
  let outputType = file.contentType;

  if (
    (targetWidth !== null || rawQ > 0) &&
    file.contentType !== "image/svg+xml"
  ) {
    try {
      let pipeline = sharp(file.buffer);
      if (targetWidth !== null) {
        pipeline = pipeline.resize({
          width: targetWidth,
          withoutEnlargement: true,
          fit: "inside",
        });
      }
      outputBuffer = await pipeline
        .webp({ quality: targetQuality, effort: 4 })
        .toBuffer();
      outputType = "image/webp";
    } catch {
      // Fall back to original buffer if sharp cannot decode
    }
  }

  const cacheControl = isQrAsset
    ? "public, max-age=300, s-maxage=300, stale-while-revalidate=3600"
    : isMutableAsset
    ? "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800"
    : "public, max-age=31536000, s-maxage=31536000, immutable";

  return new NextResponse(new Uint8Array(outputBuffer), {
    status: 200,
    headers: {
      "Content-Type": outputType,
      "Cache-Control": cacheControl,
      Vary: "Accept",
    },
  });
}
