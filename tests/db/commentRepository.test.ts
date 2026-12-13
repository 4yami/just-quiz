import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { openDatabase } from "~~/server/utils/db";
import { runMigrations } from "~~/server/utils/migrations";
import { createAuthRepository } from "~~/server/utils/authRepository";
import { createQuizRepository } from "~~/server/utils/quizRepository";
import { createCommentRepository } from "~~/server/utils/commentRepository";

let db: DatabaseSync;
let comments: ReturnType<typeof createCommentRepository>;
let quizzes: ReturnType<typeof createQuizRepository>;
let userId: string;
let quizId: string;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

beforeEach(() => {
  db = openDatabase(":memory:");
  runMigrations(db);

  const auth = createAuthRepository(db);
  quizzes = createQuizRepository(db);
  comments = createCommentRepository(db);

  userId = auth.createUser({
    email: "ada@example.com",
    username: "ada",
    passwordHash: "stored-hash",
  }).id;

  quizId = quizzes.create({
    title: "Capitals",
    description: "",
    questions: [
      {
        id: "q1",
        type: "single",
        text: "Capital of France?",
        choices: ["Paris", "London"],
        correctIndices: [0],
      },
    ],
  }).id;
});

afterEach(() => db.close());

describe("commentRepository", () => {
  it("creates a comment with its author attached", () => {
    const created = comments.create(quizId, userId, "Nice quiz!");

    expect(created).toEqual({
      id: expect.any(String),
      quizId,
      author: { id: userId, username: "ada" },
      body: "Nice quiz!",
      createdAt: expect.any(Number),
      updatedAt: expect.any(Number),
    });
    expect(comments.get(created.id)).toEqual(created);
  });

  it("lists comments for a quiz oldest first", async () => {
    const first = comments.create(quizId, userId, "First");
    await delay(2);
    const second = comments.create(quizId, userId, "Second");

    expect(comments.listByQuiz(quizId).map((comment) => comment.id)).toEqual([
      first.id,
      second.id,
    ]);
  });

  it("returns no comments for a quiz without any", () => {
    expect(comments.listByQuiz(quizId)).toEqual([]);
    expect(comments.listByQuiz("missing")).toEqual([]);
  });

  it("returns null for an unknown comment", () => {
    expect(comments.get("missing")).toBeNull();
  });

  it("removes a comment", () => {
    const created = comments.create(quizId, userId, "Delete me");

    expect(comments.remove(created.id)).toBe(true);
    expect(comments.get(created.id)).toBeNull();
    expect(comments.remove(created.id)).toBe(false);
  });

  it("keeps comments when the quiz content is updated", () => {
    const created = comments.create(quizId, userId, "Still here");

    quizzes.update(quizId, {
      title: "Updated",
      description: "",
      questions: [
        {
          id: "q2",
          type: "single",
          text: "New question?",
          choices: ["A", "B"],
          correctIndices: [0],
        },
      ],
    });

    expect(comments.get(created.id)).not.toBeNull();
  });

  it("cascades comments when the quiz is deleted", () => {
    const created = comments.create(quizId, userId, "Gone with the quiz");

    expect(quizzes.remove(quizId)).toBe(true);
    expect(comments.get(created.id)).toBeNull();
  });

  it("cascades comments when the author is deleted", () => {
    const created = comments.create(quizId, userId, "Gone with the user");

    db.prepare("DELETE FROM users WHERE id = ?").run(userId);

    expect(comments.get(created.id)).toBeNull();
  });
});
