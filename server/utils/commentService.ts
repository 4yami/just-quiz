import { normalizeComment, validateComment, type Comment } from "~~/shared/comment";
import { getDb } from "./db";
import { createCommentRepository, type CommentRepository } from "./commentRepository";
import { createQuizRepository, type QuizRepository } from "./quizRepository";

export type CommentResult<T> =
  | { ok: true; value: T }
  | { ok: false; status: number; errors: string[] };

export interface CommentService {
  list(quizId: string): Comment[] | null;
  create(quizId: string, userId: string, raw: unknown): CommentResult<Comment>;
  remove(quizId: string, commentId: string, userId: string): CommentResult<true>;
}

export const createCommentService = (
  comments: CommentRepository,
  quizzes: QuizRepository
): CommentService => {
  const list = (quizId: string): Comment[] | null => {
    if (!quizzes.exists(quizId)) return null;
    return comments.listByQuiz(quizId);
  };

  const create = (quizId: string, userId: string, raw: unknown): CommentResult<Comment> => {
    if (!quizzes.exists(quizId)) {
      return { ok: false, status: 404, errors: ["Quiz not found."] };
    }

    const normalized = normalizeComment(raw);
    const validation = validateComment(normalized);
    if (!validation.valid) {
      return { ok: false, status: 400, errors: validation.errors };
    }

    return { ok: true, value: comments.create(quizId, userId, normalized.body) };
  };

  const remove = (
    quizId: string,
    commentId: string,
    userId: string
  ): CommentResult<true> => {
    const comment = comments.get(commentId);

    if (!comment || comment.quizId !== quizId) {
      return { ok: false, status: 404, errors: ["Comment not found."] };
    }

    if (comment.author.id !== userId) {
      return { ok: false, status: 403, errors: ["You can only delete your own comments."] };
    }

    comments.remove(commentId);
    return { ok: true, value: true };
  };

  return { list, create, remove };
};

let instance: CommentService | null = null;

export const getCommentService = (): CommentService => {
  if (!instance) {
    const db = getDb();
    instance = createCommentService(createCommentRepository(db), createQuizRepository(db));
  }
  return instance;
};
