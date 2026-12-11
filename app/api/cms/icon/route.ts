import { NextResponse } from "next/server";
import sharp from "sharp";
import { readCmsBinaryFile } from "@/lib/serverCmsMedia";
import { readCmsJsonFile } from "@/lib/serverGithub";
import type { PublicStoreConfig } from "@/lib/types";

const ALLOWED_SIZES = new Set([32, 48, 64, 96, 144, 180, 192, 512]);
const ICON_CACHE_CONTROL =
  "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800";

function wrapPngAsIco(png: Buffer, size: number): Buffer {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: ICO
  header.writeUInt16LE(1, 4); // count: 1 image
  header.writeUInt8(size >= 256 ? 0 : size, 6);
  header.writeUInt8(size >= 256 ? 0 : size, 7);
  header.writeUInt8(0, 8);
  header.writeUInt8(0, 9);
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(22, 18);
  return Buffer.concat([header, png]);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawSize = Number(searchParams.get("size") || "192");
  const size = ALLOWED_SIZES.has(rawSize) ? rawSize : 192;
  const maskable = searchParams.get("maskable") === "1";
  const wantIco = searchParams.get("format") === "ico";

  let logoPath = "public/images/brand-logo.webp";
  try {
    const cfg = await readCmsJsonFile<Partial<PublicStoreConfig>>(
      "public/data/store-config.json"
    );
    const configured = cfg.data?.logoUrl?.trim();
    if (configured && configured.startsWith("/images/")) {
      logoPath = `public${configured}`;
    }
  } catch {
    // fallback to default logoPath
  }

  let source =
    (await readCmsBinaryFile(logoPath)) ||
    (await readCmsBinaryFile("public/images/brand-logo.webp")) ||
    (await readCmsBinaryFile("public/images/brand-logo.png")) ||
    (await readCmsBinaryFile("public/icons/icon-512.png"));

  if (!source) {
    source = await readCmsBinaryFile("public/images/default.jpg");
  }

  if (!source) {
    return NextResponse.json({ error: "Icon not found." }, { status: 404 });
  }

  try {
    const padRatio = maskable ? 0.16 : size <= 144 ? 0 : 0.04;
    const pad = Math.round(size * padRatio);
    const inner = Math.max(16, size - pad * 2);

    const resized = await sharp(source.buffer)
      .resize(inner, inner, {
        fit: "contain",
        background: { r: 12, g: 18, b: 32, alpha: 0 },
      })
      .png()
      .toBuffer();

    const finalPng = await sharp({
      create: {
        width: size,
        height: size,
        channels: 4,
        background: { r: 12, g: 18, b: 32, alpha: 1 },
      },
    })
      .composite([{ input: resized, gravity: "center" }])
      .png()
      .toBuffer();

    if (wantIco) {
      const ico = wrapPngAsIco(finalPng, size);
      return new NextResponse(new Uint8Array(ico), {
        status: 200,
        headers: {
          "Content-Type": "image/x-icon",
          "Cache-Control": ICON_CACHE_CONTROL,
        },
      });
    }

    return new NextResponse(new Uint8Array(finalPng), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": ICON_CACHE_CONTROL,
      },
    });
  } catch {
    return new NextResponse(new Uint8Array(source.buffer), {
      status: 200,
      headers: {
        "Content-Type": source.contentType,
        "Cache-Control": ICON_CACHE_CONTROL,
      },
    });
  }
}
