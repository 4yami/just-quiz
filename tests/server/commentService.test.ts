import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { openDatabase } from "~~/server/utils/db";
import { runMigrations } from "~~/server/utils/migrations";
import { createAuthRepository } from "~~/server/utils/authRepository";
import { createQuizRepository } from "~~/server/utils/quizRepository";
import { createCommentRepository } from "~~/server/utils/commentRepository";
import { createCommentService } from "~~/server/utils/commentService";
import { COMMENT_MAX_LENGTH } from "~~/shared/comment";

let db: DatabaseSync;
let service: ReturnType<typeof createCommentService>;
let quizId: string;
let otherQuizId: string;
let userId: string;
let otherUserId: string;

beforeEach(() => {
  db = openDatabase(":memory:");
  runMigrations(db);

  const auth = createAuthRepository(db);
  const quizzes = createQuizRepository(db);
  const comments = createCommentRepository(db);
  service = createCommentService(comments, quizzes);

  userId = auth.createUser({
    email: "ada@example.com",
    username: "ada",
    passwordHash: "stored-hash",
  }).id;

  otherUserId = auth.createUser({
    email: "grace@example.com",
    username: "grace",
    passwordHash: "stored-hash",
  }).id;

  const quiz = (title: string) =>
    quizzes.create({
      title,
      description: "",
      questions: [
        {
          id: `q-${title}`,
          type: "single",
          text: "Question?",
          choices: ["A", "B"],
          correctIndices: [0],
        },
      ],
    }).id;

  quizId = quiz("First");
  otherQuizId = quiz("Second");
});

afterEach(() => db.close());

describe("commentService.list", () => {
  it("returns an empty list for an existing quiz", () => {
    expect(service.list(quizId)).toEqual([]);
  });

  it("returns null when the quiz does not exist", () => {
    expect(service.list("missing")).toBeNull();
  });
});

describe("commentService.create", () => {
  it("creates a trimmed comment authored by the supplied user", () => {
    const result = service.create(quizId, userId, { body: "  Great quiz!  " });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.body).toBe("Great quiz!");
    expect(result.value.author).toEqual({ id: userId, username: "ada" });
  });

  it("rejects an empty body with a 400", () => {
    const result = service.create(quizId, userId, { body: "   " });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(400);
    expect(result.errors).toEqual(["Comment cannot be empty."]);
  });

  it("rejects an over-long body with a 400", () => {
    const result = service.create(quizId, userId, {
      body: "a".repeat(COMMENT_MAX_LENGTH + 1),
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(400);
  });

  it("rejects a comment on a missing quiz with a 404", () => {
    const result = service.create("missing", userId, { body: "Hello" });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(404);
  });
});

describe("commentService.remove", () => {
  it("lets an author delete their own comment", () => {
    const created = service.create(quizId, userId, { body: "Mine" });
    if (!created.ok) throw new Error("setup failed");

    const result = service.remove(quizId, created.value.id, userId);

    expect(result.ok).toBe(true);
    expect(service.list(quizId)).toEqual([]);
  });

  it("refuses to delete another user's comment with a 403", () => {
    const created = service.create(quizId, otherUserId, { body: "Not yours" });
    if (!created.ok) throw new Error("setup failed");

    const result = service.remove(quizId, created.value.id, userId);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(403);
  });

  it("returns a 404 for a missing comment", () => {
    const result = service.remove(quizId, "missing", userId);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(404);
  });

  it("returns a 404 when the comment belongs to another quiz", () => {
    const created = service.create(quizId, userId, { body: "Wrong quiz" });
    if (!created.ok) throw new Error("setup failed");

    const result = service.remove(otherQuizId, created.value.id, userId);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(404);
  });
});
