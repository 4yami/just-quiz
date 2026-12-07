import { createHash, randomBytes } from "node:crypto";
import type { PublicUser } from "~~/shared/auth";
import { normalizeLogin, validateLogin } from "~~/shared/auth";
import { getDb } from "./db";
import { createAuthRepository, type AuthRepository, type StoredUser } from "./authRepository";
import { hashPassword, verifyPassword } from "./password";

export type AuthResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: string[]; status: number };

export interface AuthService {
  login(raw: unknown): Promise<AuthResult<{ user: PublicUser; token: string; expiresAt: number }>>;
  createSession(userId: string): { token: string; expiresAt: number };
  logout(token: string): void;
  getSessionUser(token: string): PublicUser | null;
}

const DEFAULT_TTL_DAYS = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const getTtlMs = (): number => {
  const days = Number(process.env.JUSTQUIZ_SESSION_TTL_DAYS);
  const validDays = Number.isFinite(days) && days > 0 ? days : DEFAULT_TTL_DAYS;
  return validDays * MS_PER_DAY;
};

const hashToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

const toPublicUser = (user: StoredUser): PublicUser => ({
  id: user.id,
  email: user.email,
  username: user.username,
  createdAt: user.createdAt,
});

export const createAuthService = (repo: AuthRepository): AuthService => {
  // Hashing a dummy password when the user is unknown keeps the failed-login
  // path roughly constant-time, so it does not reveal whether an email exists.
  let dummyHash: Promise<string> | null = null;
  const getDummyHash = (): Promise<string> =>
    (dummyHash ??= hashPassword("justquiz-dummy-password"));

  const createSession = (userId: string): { token: string; expiresAt: number } => {
    repo.deleteExpiredSessions();

    const token = randomBytes(32).toString("base64url");
    const expiresAt = Date.now() + getTtlMs();
    repo.createSession({ tokenHash: hashToken(token), userId, expiresAt });

    return { token, expiresAt };
  };

  const login = async (
    raw: unknown
  ): Promise<AuthResult<{ user: PublicUser; token: string; expiresAt: number }>> => {
    const normalized = normalizeLogin(raw);
    const validation = validateLogin(normalized);
    if (!validation.valid) {
      return { ok: false, errors: validation.errors, status: 400 };
    }

    const user = repo.getUserByEmail(normalized.email);
    const storedHash = user?.passwordHash ?? (await getDummyHash());
    const passwordMatches = await verifyPassword(normalized.password, storedHash);

    if (!user || !passwordMatches) {
      return { ok: false, errors: ["Invalid email or password."], status: 401 };
    }

    return {
      ok: true,
      value: { user: toPublicUser(user), ...createSession(user.id) },
    };
  };

  const logout = (token: string): void => {
    if (token) repo.deleteSession(hashToken(token));
  };

  const getSessionUser = (token: string): PublicUser | null => {
    if (!token) return null;
    const user = repo.getUserBySession(hashToken(token));
    return user ? toPublicUser(user) : null;
  };

  return { login, createSession, logout, getSessionUser };
};

let instance: AuthService | null = null;

export const getAuthService = (): AuthService => {
  if (!instance) {
    instance = createAuthService(createAuthRepository(getDb()));
  }
  return instance;
};
