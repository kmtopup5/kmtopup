import crypto from "crypto";
import path from "path";
import sharp from "sharp";
import {
  buildGitHubHeaders,
  formatGitHubError,
  getServerGitHubEnv,
  getSigningSecret,
} from "./serverGithub";
import type {
  ProductCategory,
  Promotion,
  PublicStoreConfig,
  TeamRole,
  TopUpPackage,
} from "./types";

function slugifyFileName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "product"
  );
}

function computeGitBlobSha(buffer: Buffer): string {
  const header = Buffer.from(`blob ${buffer.length}\0`, "utf8");
  return crypto.createHash("sha1").update(header).update(buffer).digest("hex");
}

interface PendingCommitFile {
  repoPath: string;
  base64: string;
  blobSha: string;
  isImage: boolean;
}

/**
 * Commits all changed CMS files directly to GitHub in ONE single atomic commit
 * (without touching local disk or dirtying local Git Source Control).
 *
 * Kept in its own module (separate from `lib/serverGithub.ts`) so `sharp` is
 * only bundled into `/api/cms/publish` instead of every serverless function.
 */
export async function publishCmsFromServer(
  packages: TopUpPackage[],
  categories: ProductCategory[],
  publicConfig: PublicStoreConfig,
  promotions: Promotion[],
  actorEmail: string,
  actorRole: TeamRole
): Promise<{
  publishedPackages: TopUpPackage[];
  publishedCategories: ProductCategory[];
  publishedConfig: PublicStoreConfig;
  publishedPromotions: Promotion[];
  uploadedImagesCount: number;
  changedFilesCount: number;
  signature: string;
}> {
  const { owner, repo, branch, token } = getServerGitHubEnv();
  if (!owner || !repo || !token) {
    throw new Error(
      "Server GitHub sync environment variables are not configured."
    );
  }

  const headers = buildGitHubHeaders(token);
  const repoApiBase = `https://api.github.com/repos/${encodeURIComponent(
    owner
  )}/${encodeURIComponent(repo)}`;

  const candidates: PendingCommitFile[] = [];
  const nextPackages: TopUpPackage[] = [];

  for (const pkg of packages) {
    if (pkg.image.startsWith("data:image/")) {
      const base64 = pkg.image.split(",")[1];
      if (!base64) {
        nextPackages.push(pkg);
        continue;
      }
      const ext = pkg.image.startsWith("data:image/webp") ? "webp" : "png";
      const fileName = `${slugifyFileName(pkg.name)}-${Date.now().toString(36)}.${ext}`;
      const repoPath = `public/images/products/${fileName}`;
      const buf = Buffer.from(base64, "base64");

      candidates.push({
        repoPath,
        base64,
        blobSha: computeGitBlobSha(buf),
        isImage: true,
      });

      nextPackages.push({
        ...pkg,
        image: `/images/products/${fileName}`,
      });
    } else {
      nextPackages.push(pkg);
    }
  }

  let nextConfig = { ...publicConfig };
  if (publicConfig.fonepayQrUrl.startsWith("data:image/")) {
    const base64 = publicConfig.fonepayQrUrl.split(",")[1];
    if (base64) {
      const ext = publicConfig.fonepayQrUrl.startsWith("data:image/webp")
        ? "webp"
        : "png";
      const qrPath = `public/images/fonepay-qr.${ext}`;
      const buf = Buffer.from(base64, "base64");

      candidates.push({
        repoPath: qrPath,
        base64,
        blobSha: computeGitBlobSha(buf),
        isImage: true,
      });

      nextConfig = {
        ...nextConfig,
        fonepayQrUrl: `/images/fonepay-qr.${ext}`,
      };
    }
  }

  if (publicConfig.logoUrl && publicConfig.logoUrl.startsWith("data:image/")) {
    const base64 = publicConfig.logoUrl.split(",")[1];
    if (base64) {
      const ext = publicConfig.logoUrl.startsWith("data:image/webp")
        ? "webp"
        : "png";
      const logoPath = `public/images/brand-logo.${ext}`;
      const buf = Buffer.from(base64, "base64");

      candidates.push({
        repoPath: logoPath,
        base64,
        blobSha: computeGitBlobSha(buf),
        isImage: true,
      });

      nextConfig = {
        ...nextConfig,
        logoUrl: `/images/brand-logo.${ext}`,
      };

      // Automatically regenerate all PWA & Apple Touch PNG icons from the new logo
      try {
        const iconSpecs = [
          { path: "public/icons/icon-192.png", size: 192, pad: 16 },
          { path: "public/icons/icon-512.png", size: 512, pad: 42 },
          { path: "public/icons/icon-maskable-512.png", size: 512, pad: 84 },
          { path: "public/icons/apple-touch-icon.png", size: 180, pad: 14 },
        ];
        for (const spec of iconSpecs) {
          const inner = spec.size - spec.pad * 2;
          const resized = await sharp(buf)
            .resize(inner, inner, {
              fit: "contain",
              background: { r: 12, g: 18, b: 32, alpha: 0 },
            })
            .png()
            .toBuffer();
          const pngBuf = await sharp({
            create: {
              width: spec.size,
              height: spec.size,
              channels: 4,
              background: { r: 12, g: 18, b: 32, alpha: 1 },
            },
          })
            .composite([{ input: resized, gravity: "center" }])
            .png()
            .toBuffer();
          candidates.push({
            repoPath: spec.path,
            base64: pngBuf.toString("base64"),
            blobSha: computeGitBlobSha(pngBuf),
            isImage: true,
          });
        }
      } catch {
        // fallback gracefully if sharp fails
      }
    }
  }

  if (
    publicConfig.heroImageUrl &&
    publicConfig.heroImageUrl.startsWith("data:image/")
  ) {
    const base64 = publicConfig.heroImageUrl.split(",")[1];
    if (base64) {
      const ext = publicConfig.heroImageUrl.startsWith("data:image/webp")
        ? "webp"
        : "png";
      const heroPath = `public/images/hero-banner.${ext}`;
      const buf = Buffer.from(base64, "base64");

      candidates.push({
        repoPath: heroPath,
        base64,
        blobSha: computeGitBlobSha(buf),
        isImage: true,
      });

      nextConfig = {
        ...nextConfig,
        heroImageUrl: `/images/hero-banner.${ext}`,
      };
    }
  }

  if (Array.isArray(publicConfig.socialLinks)) {
    const nextSocialLinks = [];
    for (let i = 0; i < publicConfig.socialLinks.length; i += 1) {
      const link = publicConfig.socialLinks[i];
      if (link.iconUrl && link.iconUrl.startsWith("data:image/")) {
        const base64 = link.iconUrl.split(",")[1];
        if (base64) {
          const ext = link.iconUrl.startsWith("data:image/webp")
            ? "webp"
            : "png";
          const fileName = `${slugifyFileName(
            link.label || link.platform || "social"
          )}-${Date.now().toString(36)}-${i}.${ext}`;
          const repoPath = `public/images/social/${fileName}`;
          const buf = Buffer.from(base64, "base64");
          candidates.push({
            repoPath,
            base64,
            blobSha: computeGitBlobSha(buf),
            isImage: true,
          });
          nextSocialLinks.push({
            ...link,
            iconUrl: `/images/social/${fileName}`,
          });
          continue;
        }
      }
      nextSocialLinks.push(link);
    }
    nextConfig = {
      ...nextConfig,
      socialLinks: nextSocialLinks,
    };
  }

  const nextPromotions: Promotion[] = [];
  for (let i = 0; i < promotions.length; i += 1) {
    const promo = promotions[i];
    let desktopImage = promo.desktopImage || "";
    let mobileImage = promo.mobileImage || "";

    if (desktopImage.startsWith("data:image/")) {
      const base64 = desktopImage.split(",")[1];
      if (base64) {
        const ext = desktopImage.startsWith("data:image/webp") ? "webp" : "png";
        const fileName = `${slugifyFileName(promo.title || promo.id)}-desktop-${Date.now().toString(36)}-${i}.${ext}`;
        const repoPath = `public/images/promos/${fileName}`;
        const buf = Buffer.from(base64, "base64");
        candidates.push({
          repoPath,
          base64,
          blobSha: computeGitBlobSha(buf),
          isImage: true,
        });
        desktopImage = `/images/promos/${fileName}`;
      }
    }

    if (mobileImage.startsWith("data:image/")) {
      const base64 = mobileImage.split(",")[1];
      if (base64) {
        const ext = mobileImage.startsWith("data:image/webp") ? "webp" : "png";
        const fileName = `${slugifyFileName(promo.title || promo.id)}-mobile-${Date.now().toString(36)}-${i}.${ext}`;
        const repoPath = `public/images/promos/${fileName}`;
        const buf = Buffer.from(base64, "base64");
        candidates.push({
          repoPath,
          base64,
          blobSha: computeGitBlobSha(buf),
          isImage: true,
        });
        mobileImage = `/images/promos/${fileName}`;
      }
    }

    nextPromotions.push({
      ...promo,
      desktopImage: desktopImage || undefined,
      mobileImage: mobileImage || undefined,
    });
  }

  const nextCategories: ProductCategory[] = [];
  for (let i = 0; i < categories.length; i += 1) {
    const cat = categories[i];
    let coverImage = cat.image;
    let currencyImage = cat.currencyImage;

    if (coverImage && coverImage.startsWith("data:image/")) {
      const base64 = coverImage.split(",")[1];
      if (base64) {
        const ext = coverImage.startsWith("data:image/webp") ? "webp" : "png";
        const fileName = `${slugifyFileName(cat.name || cat.id)}-${Date.now().toString(36)}-${i}.${ext}`;
        const repoPath = `public/images/categories/${fileName}`;
        const buf = Buffer.from(base64, "base64");
        candidates.push({
          repoPath,
          base64,
          blobSha: computeGitBlobSha(buf),
          isImage: true,
        });
        coverImage = `/images/categories/${fileName}`;
      }
    }

    if (currencyImage && currencyImage.startsWith("data:image/")) {
      const base64 = currencyImage.split(",")[1];
      if (base64) {
        const ext = currencyImage.startsWith("data:image/webp")
          ? "webp"
          : "png";
        const fileName = `${slugifyFileName(cat.name || cat.id)}-currency-${Date.now().toString(36)}-${i}.${ext}`;
        const repoPath = `public/images/categories/${fileName}`;
        const buf = Buffer.from(base64, "base64");
        candidates.push({
          repoPath,
          base64,
          blobSha: computeGitBlobSha(buf),
          isImage: true,
        });
        currencyImage = `/images/categories/${fileName}`;
      }
    }

    nextCategories.push({
      ...cat,
      image: coverImage || undefined,
      currencyImage: currencyImage || undefined,
    });
  }

  const catalogJson = `${JSON.stringify(nextPackages, null, 2)}\n`;
  const categoriesJson = `${JSON.stringify(nextCategories, null, 2)}\n`;
  const configJson = `${JSON.stringify(nextConfig, null, 2)}\n`;
  const promotionsJson = `${JSON.stringify(nextPromotions, null, 2)}\n`;

  const jsonFiles: Array<{ repoPath: string; content: string }> = [
    { repoPath: "public/data/catalog.json", content: catalogJson },
    { repoPath: "public/data/categories.json", content: categoriesJson },
    { repoPath: "public/data/store-config.json", content: configJson },
    { repoPath: "public/data/promotions.json", content: promotionsJson },
  ];

  for (const jf of jsonFiles) {
    const buf = Buffer.from(jf.content, "utf8");
    candidates.push({
      repoPath: jf.repoPath,
      base64: buf.toString("base64"),
      blobSha: computeGitBlobSha(buf),
      isImage: false,
    });
  }

  const signedAt = new Date().toISOString();
  const payloadHash = crypto
    .createHash("sha256")
    .update(catalogJson)
    .update(categoriesJson)
    .update(configJson)
    .update(promotionsJson)
    .digest("hex");

  const signature = crypto
    .createHmac("sha256", getSigningSecret())
    .update(`${payloadHash}:${actorEmail}:${actorRole}:${signedAt}`)
    .digest("hex");
  const sigShort = signature.slice(0, 12);

  // 1. Read current branch HEAD commit & full recursive tree in 3 lightweight calls
  const refRes = await fetch(
    `${repoApiBase}/git/ref/heads/${encodeURIComponent(branch)}`,
    { headers, cache: "no-store" }
  );
  if (!refRes.ok) {
    throw await formatGitHubError(refRes, owner, repo, branch, "read branch ref");
  }
  const refJson = (await refRes.json()) as { object?: { sha?: string } };
  const headCommitSha = refJson.object?.sha;
  if (!headCommitSha) {
    throw new Error(`Could not resolve HEAD commit on branch ${branch}.`);
  }

  const commitRes = await fetch(`${repoApiBase}/git/commits/${headCommitSha}`, {
    headers,
    cache: "no-store",
  });
  if (!commitRes.ok) {
    throw await formatGitHubError(
      commitRes,
      owner,
      repo,
      branch,
      "read head commit"
    );
  }
  const commitJson = (await commitRes.json()) as { tree?: { sha?: string } };
  const baseTreeSha = commitJson.tree?.sha;
  if (!baseTreeSha) {
    throw new Error("Could not resolve base tree SHA.");
  }

  const treeRes = await fetch(
    `${repoApiBase}/git/trees/${baseTreeSha}?recursive=1`,
    { headers, cache: "no-store" }
  );
  const remoteBlobShas = new Map<string, string>();
  if (treeRes.ok) {
    const treeJson = (await treeRes.json()) as {
      tree?: Array<{ path?: string; sha?: string; type?: string }>;
    };
    for (const item of treeJson.tree || []) {
      if (item.type === "blob" && item.path && item.sha) {
        remoteBlobShas.set(item.path, item.sha);
      }
    }
  }

  // 2. Keep only files whose Git blob SHA differs from origin
  const changedFiles = candidates.filter(
    (c) => remoteBlobShas.get(c.repoPath) !== c.blobSha
  );

  if (changedFiles.length === 0) {
    return {
      publishedPackages: nextPackages,
      publishedCategories: nextCategories,
      publishedConfig: nextConfig,
      publishedPromotions: nextPromotions,
      uploadedImagesCount: 0,
      changedFilesCount: 0,
      signature,
    };
  }

  const uploadedImagesCount = changedFiles.filter((f) => f.isImage).length;

  // Include signed manifest in the exact same atomic commit
  const manifestJson = `${JSON.stringify(
    {
      signedBy: actorEmail,
      role: actorRole,
      signedAt,
      payloadHash,
      signature,
    },
    null,
    2
  )}\n`;
  const manifestBuf = Buffer.from(manifestJson, "utf8");
  const filesToCommit: PendingCommitFile[] = [
    ...changedFiles,
    {
      repoPath: "public/data/cms-signature.json",
      base64: manifestBuf.toString("base64"),
      blobSha: computeGitBlobSha(manifestBuf),
      isImage: false,
    },
  ];

  // 3. Upload changed blobs in parallel
  const treeEntries = await Promise.all(
    filesToCommit.map(async (file) => {
      const blobRes = await fetch(`${repoApiBase}/git/blobs`, {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          content: file.base64,
          encoding: "base64",
        }),
      });
      if (!blobRes.ok) {
        throw await formatGitHubError(
          blobRes,
          owner,
          repo,
          branch,
          `upload ${file.repoPath}`
        );
      }
      const blobJson = (await blobRes.json()) as { sha?: string };
      if (!blobJson.sha) {
        throw new Error(`Missing blob SHA for ${file.repoPath}`);
      }
      return {
        path: file.repoPath,
        mode: "100644" as const,
        type: "blob" as const,
        sha: blobJson.sha,
      };
    })
  );

  // 4. Create new tree, single signed commit, and advance branch ref
  const newTreeRes = await fetch(`${repoApiBase}/git/trees`, {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      base_tree: baseTreeSha,
      tree: treeEntries,
    }),
  });
  if (!newTreeRes.ok) {
    throw await formatGitHubError(
      newTreeRes,
      owner,
      repo,
      branch,
      "create git tree"
    );
  }
  const newTreeJson = (await newTreeRes.json()) as { sha?: string };
  if (!newTreeJson.sha) {
    throw new Error("Could not create new Git tree.");
  }

  const summaryNames = changedFiles
    .map((f) => path.posix.basename(f.repoPath))
    .slice(0, 4)
    .join(", ");
  const moreSuffix =
    changedFiles.length > 4 ? ` +${changedFiles.length - 4} more` : "";
  // Live CMS reads from GitHub + revalidateTag("cms-data"); [skip ci] avoids redundant Vercel rebuilds
  const commitMessage = `sync(${actorRole}:${actorEmail}): update ${summaryNames}${moreSuffix} [sig:${sigShort}] [skip ci]`;

  const newCommitRes = await fetch(`${repoApiBase}/git/commits`, {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: commitMessage,
      tree: newTreeJson.sha,
      parents: [headCommitSha],
    }),
  });
  if (!newCommitRes.ok) {
    throw await formatGitHubError(
      newCommitRes,
      owner,
      repo,
      branch,
      "create commit"
    );
  }
  const newCommitJson = (await newCommitRes.json()) as { sha?: string };
  if (!newCommitJson.sha) {
    throw new Error("Could not create Git commit.");
  }

  const updateRefRes = await fetch(
    `${repoApiBase}/git/refs/heads/${encodeURIComponent(branch)}`,
    {
      method: "PATCH",
      headers: {
        ...headers,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sha: newCommitJson.sha,
        force: false,
      }),
    }
  );
  if (!updateRefRes.ok) {
    throw await formatGitHubError(
      updateRefRes,
      owner,
      repo,
      branch,
      "update branch ref"
    );
  }

  return {
    publishedPackages: nextPackages,
    publishedCategories: nextCategories,
    publishedConfig: nextConfig,
    publishedPromotions: nextPromotions,
    uploadedImagesCount,
    changedFilesCount: changedFiles.length,
    signature,
  };
}
