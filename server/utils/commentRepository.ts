import type { DatabaseSync } from "node:sqlite";
import { generateId } from "~~/shared/id";
import type { Comment } from "~~/shared/comment";

export interface CommentRepository {
  listByQuiz(quizId: string): Comment[];
  get(id: string): Comment | null;
  create(quizId: string, userId: string, body: string): Comment;
  remove(id: string): boolean;
}

type CommentRow = {
  id: string;
  quiz_id: string;
  user_id: string;
  username: string;
  body: string;
  created_at: number;
  updated_at: number;
};

const SELECT_COMMENT = `
  SELECT c.id, c.quiz_id, c.user_id, c.body, c.created_at, c.updated_at, u.username
  FROM comments c
  JOIN users u ON u.id = c.user_id
`;

const toComment = (row: CommentRow): Comment => ({
  id: row.id,
  quizId: row.quiz_id,
  author: {
    id: row.user_id,
    username: row.username,
  },
  body: row.body,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const createCommentRepository = (db: DatabaseSync): CommentRepository => {
  const get = (id: string): Comment | null => {
    const row = db.prepare(`${SELECT_COMMENT} WHERE c.id = ?`).get(id) as
      | CommentRow
      | undefined;
    return row ? toComment(row) : null;
  };

  const listByQuiz = (quizId: string): Comment[] => {
    const rows = db
      .prepare(`${SELECT_COMMENT} WHERE c.quiz_id = ? ORDER BY c.created_at ASC, c.rowid ASC`)
      .all(quizId) as CommentRow[];
    return rows.map(toComment);
  };

  const create = (quizId: string, userId: string, body: string): Comment => {
    const id = generateId();
    const now = Date.now();

    db.prepare(
      `INSERT INTO comments (id, quiz_id, user_id, body, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(id, quizId, userId, body, now, now);

    return get(id)!;
  };

  const remove = (id: string): boolean => {
    const result = db.prepare("DELETE FROM comments WHERE id = ?").run(id);
    return Number(result.changes) > 0;
  };

  return { listByQuiz, get, create, remove };
};
