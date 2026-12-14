import type { Comment, CommentInput } from "~~/shared/comment";

export type CommentFetcher = <T = any>(
  url: string,
  options?: { method?: string; body?: unknown }
) => Promise<T>;

export interface CommentApi {
  list(quizId: string): Promise<Comment[]>;
  create(quizId: string, input: CommentInput): Promise<Comment>;
  remove(quizId: string, commentId: string): Promise<void>;
}

const toCommentError = (error: unknown): never => {
  const errors =
    (error as any)?.data?.errors ?? (error as any)?.data?.data?.errors;
  if (Array.isArray(errors) && errors.length > 0) {
    throw new Error(errors.join("\n"));
  }
  throw error;
};

export const createCommentApi = (fetcher: CommentFetcher, base = "/api"): CommentApi => {
  const request = async <T>(url: string, options?: { method?: string; body?: unknown }) => {
    try {
      return await fetcher<T>(url, options);
    } catch (error) {
      return toCommentError(error);
    }
  };

  const quizPath = (quizId: string) => `${base}/quizzes/${encodeURIComponent(quizId)}/comments`;

  return {
    list: (quizId) => request<Comment[]>(quizPath(quizId)),
    create: (quizId, input) =>
      request<Comment>(quizPath(quizId), { method: "POST", body: input }),
    remove: async (quizId, commentId) => {
      await request<null>(`${quizPath(quizId)}/${encodeURIComponent(commentId)}`, {
        method: "DELETE",
      });
    },
  };
};
