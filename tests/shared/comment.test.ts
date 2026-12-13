import { describe, expect, it } from "vitest";
import {
  COMMENT_MAX_LENGTH,
  normalizeComment,
  validateComment,
} from "~~/shared/comment";

describe("normalizeComment", () => {
  it("trims the body", () => {
    expect(normalizeComment({ body: "  hello  " })).toEqual({ body: "hello" });
  });

  it("treats missing or non-string bodies as empty", () => {
    expect(normalizeComment({})).toEqual({ body: "" });
    expect(normalizeComment({ body: 42 })).toEqual({ body: "" });
    expect(normalizeComment(null)).toEqual({ body: "" });
  });
});

describe("validateComment", () => {
  it("accepts a non-empty body", () => {
    expect(validateComment({ body: "A useful comment." })).toEqual({
      valid: true,
      errors: [],
    });
  });

  it("rejects empty and whitespace-only bodies", () => {
    expect(validateComment({ body: "" }).valid).toBe(false);
    expect(validateComment({ body: "   " }).valid).toBe(false);
  });

  it("accepts a body at the maximum length", () => {
    expect(validateComment({ body: "a".repeat(COMMENT_MAX_LENGTH) }).valid).toBe(true);
  });

  it("rejects a body over the maximum length", () => {
    const result = validateComment({ body: "a".repeat(COMMENT_MAX_LENGTH + 1) });

    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain(String(COMMENT_MAX_LENGTH));
  });
});
