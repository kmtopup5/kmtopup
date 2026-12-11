import fs from "fs/promises";
import path from "path";

export interface ServerCmsStatus {
  configured: boolean;
  missingVars: string[];
  repoHint: string | null;
  branch: string;
}

function cleanEnvValue(raw: string | undefined): string {
  if (!raw) return "";
  return raw.trim().replace(/^["']|["']$/g, "").trim();
}

export function getServerGitHubEnv() {
  let owner = cleanEnvValue(process.env.GITHUB_OWNER);
  let repo = cleanEnvValue(process.env.GITHUB_REPO);
  const branch = cleanEnvValue(process.env.GITHUB_BRANCH) || "main";
  const token = cleanEnvValue(process.env.GITHUB_TOKEN);

  // Auto-normalize if someone pasted a full GitHub URL or "owner/repo" into GITHUB_REPO
  repo = repo
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/^\/+|\/+$/g, "");
  if (repo.includes("/")) {
    const [urlOwner, urlRepo] = repo.split("/");
    if (!owner && urlOwner) owner = urlOwner;
    if (urlRepo) repo = urlRepo;
  }
  owner = owner
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/^\/+|\/+$/g, "");

  return { owner, repo, branch, token };
}

export function getSigningSecret(): string {
  const fromEnv = cleanEnvValue(process.env.SESSION_SECRET);
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  return "km-topup-local-dev-session-secret-change-in-production";
}

export function getServerCmsStatus(): ServerCmsStatus {
  const { owner, repo, branch, token } = getServerGitHubEnv();
  const missingVars: string[] = [];
  if (!owner) missingVars.push("GITHUB_OWNER");
  if (!repo) missingVars.push("GITHUB_REPO");
  if (!token) missingVars.push("GITHUB_TOKEN");

  const configured = missingVars.length === 0;
  return {
    configured,
    missingVars,
    repoHint: configured ? `${owner}/${repo}` : null,
    branch,
  };
}

export function buildGitHubHeaders(
  token: string,
  accept = "application/vnd.github+json"
) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: accept,
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "km-topup-cms",
  };
}

export async function formatGitHubError(
  res: Response,
  owner: string,
  repo: string,
  branch: string,
  context: string
): Promise<Error> {
  const errJson = (await res.json().catch(() => null)) as {
    message?: string;
  } | null;

  if (res.status === 401) {
    return new Error(
      "GitHub token is invalid or expired (401). Generate a new token and update GITHUB_TOKEN in your environment variables."
    );
  }
  if (res.status === 403) {
    return new Error(
      `GitHub token permission denied (403) on ${owner}/${repo}. Enable Repository permissions → Contents: Read and write on your Fine-Grained Token.`
    );
  }
  if (res.status === 404) {
    return new Error(
      `GitHub repository or branch not found (404): ${owner}/${repo} (branch: ${branch}). Check GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH, and repo access.`
    );
  }
  if (res.status === 422 && context === "update branch ref") {
    return new Error(
      "Repository was updated while saving. Please click Save once more."
    );
  }
  return new Error(
    errJson?.message || `Remote sync failed (${res.status}) during ${context}`
  );
}

/**
 * Reads a UTF-8 JSON file from GitHub first (when configured), falling back to
 * local `public/data/...` disk. Ensures every visitor sees live committed CMS data immediately.
 */
export async function readCmsJsonFile<T>(
  repoPath: string,
  options?: { useDefaultFetchCache?: boolean }
): Promise<{
  data: T | null;
  source: "github" | "local" | "none";
}> {
  const { owner, repo, branch, token } = getServerGitHubEnv();

  if (owner && repo && token) {
    try {
      const apiUrl = `https://api.github.com/repos/${encodeURIComponent(
        owner
      )}/${encodeURIComponent(repo)}/contents/${repoPath}?ref=${encodeURIComponent(
        branch
      )}`;
      const res = await fetch(apiUrl, {
        headers: buildGitHubHeaders(token),
        ...(options?.useDefaultFetchCache ? {} : { cache: "no-store" as const }),
      });
      if (res.ok) {
        const json = (await res.json()) as { content?: string };
        if (json.content) {
          const decoded = Buffer.from(json.content, "base64").toString("utf8");
          return { data: JSON.parse(decoded) as T, source: "github" };
        }
      }
    } catch {
      // fall back to local disk
    }
  }

  try {
    const dataFile = repoPath.replace(/^public\/data\//, "");
    const abs = path.join(process.cwd(), "public", "data", dataFile);
    const raw = await fs.readFile(abs, "utf8");
    return { data: JSON.parse(raw) as T, source: "local" };
  } catch {
    return { data: null, source: "none" };
  }
}

/**
 * Commits a single data file to GitHub only when its content actually changed
 * compared to the existing file on the target branch (used for config/orders.json,
 * config/team.json, and public/data/store-config.json).
 *
 * Always tags commit messages with `[skip ci]` so Vercel skips redundant rebuilds
 * for runtime data writes that are already read live from GitHub.
 */
export async function commitFileToServerGitHub(
  repoPath: string,
  contentBase64: string,
  message: string
): Promise<{ committed: boolean }> {
  const { owner, repo, branch, token } = getServerGitHubEnv();
  if (!owner || !repo || !token) {
    throw new Error(
      "Server GitHub sync environment variables are not configured."
    );
  }

  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(
    owner
  )}/${encodeURIComponent(repo)}/contents/${repoPath}`;

  const headers = buildGitHubHeaders(token);

  let sha: string | undefined;
  const existingRes = await fetch(
    `${apiUrl}?ref=${encodeURIComponent(branch)}`,
    { headers, cache: "no-store" }
  );

  if (existingRes.ok) {
    const existingData = (await existingRes.json()) as {
      sha?: string;
      content?: string;
    };
    sha = existingData.sha;
    const normalizedRemote = (existingData.content || "").replace(/\s+/g, "");
    const normalizedLocal = contentBase64.replace(/\s+/g, "");
    if (normalizedRemote && normalizedRemote === normalizedLocal) {
      return { committed: false };
    }
  } else if (existingRes.status !== 404) {
    throw await formatGitHubError(
      existingRes,
      owner,
      repo,
      branch,
      `lookup ${repoPath}`
    );
  }

  const finalMessage = /\[skip ci\]/i.test(message)
    ? message
    : `${message} [skip ci]`;

  const putRes = await fetch(apiUrl, {
    method: "PUT",
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: finalMessage,
      content: contentBase64,
      branch,
      ...(sha ? { sha } : {}),
    }),
  });

  if (!putRes.ok) {
    throw await formatGitHubError(putRes, owner, repo, branch, repoPath);
  }

  return { committed: true };
}
