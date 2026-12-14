import { describe, expect, it } from "vitest";
import { createCommentApi, type CommentFetcher } from "~/utils/commentApi";
import type { Comment } from "~~/shared/comment";

const current: Comment = {
  id: "comment 1",
  quizId: "quiz 1",
  author: { id: "user-1", username: "ada" },
  body: "Hello",
  createdAt: 1,
  updatedAt: 1,
};

type Call = { url: string; options?: { method?: string; body?: unknown } };

const makeApi = (handler: (url: string, options?: Call["options"]) => unknown) => {
  const calls: Call[] = [];
  const fetcher: CommentFetcher = async (url, options) => {
    calls.push({ url, options });
    return handler(url, options) as any;
  };
  return { api: createCommentApi(fetcher), calls };
};

describe("commentApi", () => {
  it("lists comments for an encoded quiz id", async () => {
    const { api, calls } = makeApi(() => [current]);

    await expect(api.list("quiz 1")).resolves.toEqual([current]);
    expect(calls[0]!.url).toBe("/api/quizzes/quiz%201/comments");
  });

  it("creates a comment", async () => {
    const { api, calls } = makeApi(() => current);
    const input = { body: "Hello" };

    await expect(api.create("quiz 1", input)).resolves.toEqual(current);
    expect(calls[0]!.url).toBe("/api/quizzes/quiz%201/comments");
    expect(calls[0]!.options).toMatchObject({ method: "POST", body: input });
  });

  it("removes a comment", async () => {
    const { api, calls } = makeApi(() => undefined);

    await api.remove("quiz 1", "comment 1");

    expect(calls[0]!.url).toBe("/api/quizzes/quiz%201/comments/comment%201");
    expect(calls[0]!.options?.method).toBe("DELETE");
  });

  it("turns validation errors into one message", async () => {
    const fetcher: CommentFetcher = async () => {
      throw { data: { errors: ["Comment cannot be empty."] } };
    };
    const api = createCommentApi(fetcher);

    await expect(api.create("quiz-1", { body: "" })).rejects.toThrow(
      "Comment cannot be empty."
    );
  });

  it("also unwraps Nitro's nested error envelope", async () => {
    const fetcher: CommentFetcher = async () => {
      throw { data: { data: { errors: ["Nested error"] } } };
    };
    const api = createCommentApi(fetcher);

    await expect(api.create("quiz-1", { body: "x" })).rejects.toThrow("Nested error");
  });
});
