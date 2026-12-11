import fs from "fs/promises";
import path from "path";
import { buildGitHubHeaders, getServerGitHubEnv } from "./serverGithub";

/**
 * Reads a binary image from GitHub first (when configured) so newly uploaded or
 * replaced images (like Fonepay QR) appear immediately without redeploying or
 * modifying local git files; falls back to local `public/images/` disk.
 *
 * Kept in its own module (separate from `lib/serverGithub.ts`) so Next.js file
 * tracing only includes `public/images/` in media/icon/og routes instead of
 * every serverless function in the app.
 */
export async function readCmsBinaryFile(
  repoPath: string,
  options?: { preferLocal?: boolean }
): Promise<{
  buffer: Buffer;
  contentType: string;
} | null> {
  if (
    !repoPath.startsWith("public/images/") ||
    repoPath.includes("..") ||
    repoPath.includes("\\")
  ) {
    return null;
  }

  const ext = path.extname(repoPath).toLowerCase();
  const contentType =
    ext === ".webp"
      ? "image/webp"
      : ext === ".png"
      ? "image/png"
      : ext === ".jpg" || ext === ".jpeg"
      ? "image/jpeg"
      : ext === ".svg"
      ? "image/svg+xml"
      : "application/octet-stream";

  const readLocal = async () => {
    try {
      const imgRel = repoPath.replace(/^public\/images\//, "");
      const abs = path.join(process.cwd(), "public", "images", imgRel);
      const buffer = await fs.readFile(abs);
      return { buffer, contentType };
    } catch {
      return null;
    }
  };

  // For immutable hashed/static images, local disk is instant and avoids a GitHub API roundtrip.
  if (options?.preferLocal) {
    const localFile = await readLocal();
    if (localFile) return localFile;
  }

  // Prefer live GitHub content when CMS env vars are configured
  const { owner, repo, branch, token } = getServerGitHubEnv();
  if (owner && repo && token) {
    try {
      const apiUrl = `https://api.github.com/repos/${encodeURIComponent(
        owner
      )}/${encodeURIComponent(repo)}/contents/${repoPath}?ref=${encodeURIComponent(
        branch
      )}`;
      const res = await fetch(apiUrl, {
        headers: buildGitHubHeaders(token, "application/vnd.github.raw+json"),
        cache: "no-store",
      });
      if (res.ok) {
        const arrBuf = await res.arrayBuffer();
        return { buffer: Buffer.from(arrBuf), contentType };
      }
    } catch {
      // fall back to local disk
    }
  }

  // Fall back to bundled/local disk file
  return readLocal();
}
