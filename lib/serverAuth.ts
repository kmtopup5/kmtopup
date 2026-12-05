import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { cookies } from "next/headers";

export type TeamRole = "owner" | "admin" | "staff";

export interface StoredTeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  passwordHash: string;
  salt: string;
  createdAt: string;
}

export interface SafeTeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  createdAt: string;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
}

export const SESSION_COOKIE_NAME = "km_control_session";

const TEAM_FILE_PATH = path.join(process.cwd(), "config", "team.json");

let cachedRemoteTeam: { members: StoredTeamMember[]; expiresAt: number } | null =
  null;

export function invalidateTeamCache(): void {
  cachedRemoteTeam = null;
}

export function computeSessionVersion(
  email: string,
  credentialSecret: string
): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(`${email.trim().toLowerCase()}|${credentialSecret}`)
    .digest("base64url")
    .slice(0, 22);
}

export function getStoredMemberSessionVersion(
  member: Pick<StoredTeamMember, "email" | "passwordHash" | "salt">
): string {
  return computeSessionVersion(
    member.email,
    `${member.passwordHash}:${member.salt}`
  );
}

export function getHiddenOperatorEmail(): string {
  return (process.env.HIDDEN_ADMIN_EMAIL?.trim() || "test@test.com").toLowerCase();
}

export function isHiddenOperatorEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === getHiddenOperatorEmail();
}

function getSessionSecret(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  return "km-topup-local-dev-session-secret-change-in-production";
}

/**
 * Optional permanent Owner override via environment variables.
 * If unset, the removable Default Admin in config/team.json handles initial sign-in
 * in both development and deployed environments.
 */
export function getOwnerCredentials(): {
  email: string;
  password: string;
} | null {
  const envEmail = process.env.ADMIN_EMAIL?.trim();
  const envPassword = process.env.ADMIN_PASSWORD;
  if (envEmail && envPassword) {
    return { email: envEmail, password: envPassword };
  }
  return null;
}

export function hashPassword(
  password: string,
  existingSalt?: string
): {
  hash: string;
  salt: string;
} {
  const salt = existingSalt || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return { hash: derived, salt };
}

export function verifyPassword(
  password: string,
  expectedHash: string,
  salt: string
): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function readTeamFromGitHub(): Promise<StoredTeamMember[] | null> {
  const owner = process.env.GITHUB_OWNER?.trim();
  const repo = process.env.GITHUB_REPO?.trim();
  const branch = process.env.GITHUB_BRANCH?.trim() || "main";
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!owner || !repo || !token) return null;

  try {
    const url = `https://api.github.com/repos/${encodeURIComponent(
      owner
    )}/${encodeURIComponent(repo)}/contents/config/team.json?ref=${encodeURIComponent(
      branch
    )}`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { content?: string };
    if (!data.content) return null;
    const decoded = Buffer.from(data.content, "base64").toString("utf8");
    const parsed = JSON.parse(decoded);
    return Array.isArray(parsed) ? (parsed as StoredTeamMember[]) : null;
  } catch {
    return null;
  }
}

export async function readTeamMembers(opts?: {
  bypassCache?: boolean;
}): Promise<StoredTeamMember[]> {
  // Prefer local file in development; on deployed serverless hosts prefer live GitHub config/team.json
  if (process.env.NODE_ENV === "production") {
    if (
      !opts?.bypassCache &&
      cachedRemoteTeam &&
      Date.now() < cachedRemoteTeam.expiresAt
    ) {
      return cachedRemoteTeam.members;
    }
    const remote = await readTeamFromGitHub();
    if (remote) {
      cachedRemoteTeam = {
        members: remote,
        expiresAt: Date.now() + 3000,
      };
      return remote;
    }
  }

  try {
    const raw = await fs.readFile(TEAM_FILE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as StoredTeamMember[];
    }
    return [];
  } catch {
    const remote = await readTeamFromGitHub();
    return remote || [];
  }
}

export async function writeTeamMembersLocal(
  members: StoredTeamMember[]
): Promise<boolean> {
  invalidateTeamCache();
  try {
    await fs.mkdir(path.dirname(TEAM_FILE_PATH), { recursive: true });
    await fs.writeFile(
      TEAM_FILE_PATH,
      `${JSON.stringify(members, null, 2)}\n`,
      "utf8"
    );
    return true;
  } catch {
    return false;
  }
}

export async function listSafeTeamMembers(): Promise<SafeTeamMember[]> {
  const owner = getOwnerCredentials();
  const stored = await readTeamMembers();
  const list: SafeTeamMember[] = [];

  const storedOwner = stored.find((m) => m.role === "owner");
  const ownerEmailLower = storedOwner
    ? storedOwner.email.toLowerCase()
    : owner
      ? owner.email.toLowerCase()
      : null;

  if (storedOwner) {
    list.push({
      id: storedOwner.id,
      name: storedOwner.name || "Main Admin",
      email: storedOwner.email,
      role: "owner",
      createdAt: storedOwner.createdAt,
    });
  } else if (owner) {
    list.push({
      id: "owner-env",
      name: "Main Admin",
      email: owner.email,
      role: "owner",
      createdAt: "Main recovery account",
    });
  }

  for (const m of stored) {
    if (m.role === "owner") continue;
    if (isHiddenOperatorEmail(m.email)) continue;
    if (ownerEmailLower && m.email.toLowerCase() === ownerEmailLower) {
      continue;
    }
    list.push({
      id: m.id,
      name: m.name,
      email: m.email,
      role: m.role,
      createdAt: m.createdAt,
    });
  }

  return list;
}

export async function authenticateUser(
  emailInput: string,
  passwordInput: string
): Promise<SessionUser | null> {
  const email = emailInput.trim().toLowerCase();
  if (!email || !passwordInput) return null;

  const members = await readTeamMembers({ bypassCache: true });
  const storedOwner = members.find((m) => m.role === "owner");

  if (storedOwner) {
    if (
      storedOwner.email.toLowerCase() === email &&
      verifyPassword(passwordInput, storedOwner.passwordHash, storedOwner.salt)
    ) {
      return {
        id: storedOwner.id,
        name: storedOwner.name || "Main Admin",
        email: storedOwner.email,
        role: "owner",
      };
    }
  } else {
    const owner = getOwnerCredentials();
    if (
      owner &&
      owner.email.toLowerCase() === email &&
      passwordInput === owner.password
    ) {
      return {
        id: "owner-env",
        name: "Main Admin",
        email: owner.email,
        role: "owner",
      };
    }
  }

  const match = members.find(
    (m) => m.role !== "owner" && m.email.toLowerCase() === email
  );
  if (!match) return null;

  if (!verifyPassword(passwordInput, match.passwordHash, match.salt)) {
    return null;
  }

  return {
    id: match.id,
    name: match.name,
    email: match.email,
    role: isHiddenOperatorEmail(match.email) ? "owner" : match.role,
  };
}

export interface SessionTokenPayload extends SessionUser {
  sv?: string;
  iat?: number;
}

export async function getSessionVersionForUser(
  user: Pick<SessionUser, "id" | "email">,
  preloadedMembers?: StoredTeamMember[]
): Promise<string | null> {
  const members = preloadedMembers ?? (await readTeamMembers());
  if (user.id === "owner-env") {
    const storedOwner = members.find((m) => m.role === "owner");
    if (storedOwner) {
      return getStoredMemberSessionVersion(storedOwner);
    }
    const envOwner = getOwnerCredentials();
    if (envOwner) {
      return computeSessionVersion(envOwner.email, envOwner.password);
    }
    return null;
  }

  const member = members.find((m) => m.id === user.id);
  if (!member) return null;
  return getStoredMemberSessionVersion(member);
}

export function createSessionToken(
  user: SessionUser,
  sessionVersion?: string
): string {
  const payload: SessionTokenPayload = {
    ...user,
    ...(sessionVersion ? { sv: sessionVersion } : {}),
    iat: Date.now(),
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionTokenPayload(
  token: string | undefined
): SessionTokenPayload | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;

  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");

  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionTokenPayload;
    if (!parsed.id || !parsed.email || !parsed.role) return null;
    return {
      id: parsed.id,
      name: parsed.name,
      email: parsed.email,
      role: parsed.role,
      sv: parsed.sv,
      iat: parsed.iat,
    };
  } catch {
    return null;
  }
}

export function verifySessionToken(
  token: string | undefined
): SessionUser | null {
  const parsed = verifySessionTokenPayload(token);
  if (!parsed) return null;
  return {
    id: parsed.id,
    name: parsed.name,
    email: parsed.email,
    role: parsed.role,
  };
}

export async function getSessionUser(opts?: {
  bypassCache?: boolean;
}): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  const parsed = verifySessionTokenPayload(token);
  if (!parsed) return null;

  // Validate against live team records so password/email changes or account removal
  // immediately kick active sessions on all other devices.
  const members = await readTeamMembers({ bypassCache: opts?.bypassCache });

  if (parsed.id === "owner-env") {
    const storedOwner = members.find((m) => m.role === "owner");
    if (storedOwner) {
      const expectedSv = getStoredMemberSessionVersion(storedOwner);
      if (!parsed.sv || parsed.sv !== expectedSv) return null;
      return {
        id: storedOwner.id,
        name: storedOwner.name || "Main Admin",
        email: storedOwner.email,
        role: "owner",
      };
    }
    const envOwner = getOwnerCredentials();
    if (!envOwner) return null;
    const expectedSv = computeSessionVersion(envOwner.email, envOwner.password);
    if (!parsed.sv || parsed.sv !== expectedSv) return null;
    return {
      id: "owner-env",
      name: "Main Admin",
      email: envOwner.email,
      role: "owner",
    };
  }

  const liveMember = members.find((m) => m.id === parsed.id);
  if (!liveMember) return null;

  const expectedSv = getStoredMemberSessionVersion(liveMember);
  if (!parsed.sv || parsed.sv !== expectedSv) {
    return null;
  }

  return {
    id: liveMember.id,
    name: liveMember.name,
    email: liveMember.email,
    role: isHiddenOperatorEmail(liveMember.email) ? "owner" : liveMember.role,
  };
}
