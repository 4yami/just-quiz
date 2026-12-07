import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "~~/server/utils/password";

describe("password hashing", () => {
  it("hashes without storing the plaintext", async () => {
    const stored = await hashPassword("password123");

    expect(stored).not.toContain("password123");
    expect(stored.startsWith("scrypt$16384$8$1$")).toBe(true);
  });

  it("verifies the correct password and rejects a wrong one", async () => {
    const stored = await hashPassword("password123");

    await expect(verifyPassword("password123", stored)).resolves.toBe(true);
    await expect(verifyPassword("wrong", stored)).resolves.toBe(false);
  });

  it("produces a different hash each time for the same password", async () => {
    expect(await hashPassword("same")).not.toBe(await hashPassword("same"));
  });

  it("returns false for malformed stored hashes", async () => {
    await expect(verifyPassword("x", "not-a-hash")).resolves.toBe(false);
    await expect(verifyPassword("x", "")).resolves.toBe(false);
    await expect(verifyPassword("x", "scrypt$16384$8$1$onlyfive")).resolves.toBe(false);
  });
});
