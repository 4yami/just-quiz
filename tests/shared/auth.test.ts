import { describe, expect, it } from "vitest";
import { normalizeLogin, validateLogin } from "~~/shared/auth";

describe("normalizeLogin", () => {
  it("trims and lowercases the email and keeps the password verbatim", () => {
    expect(normalizeLogin({ email: "  Ada@Example.COM ", password: " Secret " })).toEqual({
      email: "ada@example.com",
      password: " Secret ",
    });
  });

  it("returns empty strings for non-object input", () => {
    expect(normalizeLogin(null)).toEqual({ email: "", password: "" });
  });
});

describe("validateLogin", () => {
  it("accepts a valid email and non-empty password", () => {
    expect(validateLogin({ email: "ada@example.com", password: "password123" })).toEqual({
      valid: true,
      errors: [],
    });
  });

  it("rejects a malformed email and an empty password together", () => {
    const result = validateLogin({ email: "not-an-email", password: "" });

    expect(result.valid).toBe(false);
    expect(result.errors).toHaveLength(2);
  });

  it("rejects a missing email", () => {
    const result = validateLogin({ password: "password123" });

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual(["Email is required."]);
  });
});
