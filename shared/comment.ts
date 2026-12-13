// shared/comment.ts
// Comment types and validation shared by the Vue app and Nitro server.

import type { ValidationResult } from "./quiz";

export const COMMENT_MAX_LENGTH = 1000;

export interface CommentAuthor {
  id: string;
  username: string;
}

export interface Comment {
  id: string;
  quizId: string;
  author: CommentAuthor;
  body: string;
  createdAt: number;
  updatedAt: number;
}

export interface CommentInput {
  body: string;
}

/** Trim the body so blank whitespace is treated as an empty comment. */
export const normalizeComment = (raw: unknown): CommentInput => {
  const data = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  return {
    body: typeof data.body === "string" ? data.body.trim() : "",
  };
};

/** Validate an already-normalised comment (or raw data that matches the shape). */
export const validateComment = (data: unknown): ValidationResult => {
  const errors: string[] = [];
  const input = (data && typeof data === "object" ? data : {}) as Partial<CommentInput>;

  if (typeof input.body !== "string" || !input.body.trim()) {
    errors.push("Comment cannot be empty.");
  } else if (input.body.trim().length > COMMENT_MAX_LENGTH) {
    errors.push(`Comment must be at most ${COMMENT_MAX_LENGTH} characters.`);
  }

  return { valid: errors.length === 0, errors };
};
