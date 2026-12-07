import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { openDatabase } from "~~/server/utils/db";
import { runMigrations } from "~~/server/utils/migrations";
import { createAuthRepository } from "~~/server/utils/authRepository";
import { createAuthService } from "~~/server/utils/authService";
import { hashPassword } from "~~/server/utils/password";

const PASSWORD = "password123";
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

let db: DatabaseSync;
let repo: ReturnType<typeof createAuthRepository>;
let service: ReturnType<typeof createAuthService>;
let userId: string;

beforeEach(async () => {
  db = openDatabase(":memory:");
  runMigrations(db);
  repo = createAuthRepository(db);
  service = createAuthService(repo);

  const user = repo.createUser({
    email: "ada@example.com",
    username: "ada",
    passwordHash: await hashPassword(PASSWORD),
  });
  userId = user.id;
});

afterEach(() => db.close());

describe("authService.login", () => {
  it("returns a session token and a public user on valid credentials", async () => {
    const result = await service.login({ email: "ada@example.com", password: PASSWORD });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.user).toEqual({
      id: userId,
      email: "ada@example.com",
      username: "ada",
      createdAt: expect.any(Number),
    });
    expect(result.value.user).not.toHaveProperty("passwordHash");
    expect(result.value.token).toBeTruthy();
    expect(result.value.expiresAt).toBeGreaterThan(Date.now());
  });

  it("accepts the email in a different case", async () => {
    const result = await service.login({ email: "ADA@EXAMPLE.COM", password: PASSWORD });

    expect(result.ok).toBe(true);
  });

  it("rejects a wrong password with a generic 401", async () => {
    const result = await service.login({ email: "ada@example.com", password: "wrong" });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(401);
    expect(result.errors).toEqual(["Invalid email or password."]);
  });

  it("returns the same error for an unknown email", async () => {
    const result = await service.login({ email: "nobody@example.com", password: PASSWORD });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(401);
    expect(result.errors).toEqual(["Invalid email or password."]);
  });

  it("rejects invalid input with a 400 before looking up the user", async () => {
    const result = await service.login({ email: "not-an-email", password: "" });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(400);
    expect(result.errors.length).toBeGreaterThan(0);
  });
});

describe("authService sessions", () => {
  it("resolves a user from a created session", () => {
    const { token } = service.createSession(userId);

    expect(service.getSessionUser(token)).toEqual(
      expect.objectContaining({ id: userId, username: "ada" })
    );
  });

  it("returns null for unknown or empty tokens", () => {
    expect(service.getSessionUser("unknown")).toBeNull();
    expect(service.getSessionUser("")).toBeNull();
  });

  it("invalidates the session on logout", () => {
    const { token } = service.createSession(userId);

    service.logout(token);

    expect(service.getSessionUser(token)).toBeNull();
  });

  it("does not resolve expired sessions", () => {
    repo.createSession({
      tokenHash: hashToken("expired"),
      userId,
      expiresAt: Date.now() - 1,
    });

    expect(service.getSessionUser("expired")).toBeNull();
  });

  it("cleans up expired sessions when creating a new one", () => {
    repo.createSession({
      tokenHash: hashToken("expired"),
      userId,
      expiresAt: Date.now() - 1,
    });

    service.createSession(userId);

    const row = db
      .prepare("SELECT COUNT(*) AS n FROM sessions WHERE expires_at <= ?")
      .get(Date.now()) as { n: number };
    expect(row.n).toBe(0);
  });
});
