-- 004_comments.sql — flat, authenticated comments on quizzes.

CREATE TABLE comments (
  id         TEXT PRIMARY KEY,
  quiz_id    TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
  body       TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX idx_comments_quiz_created ON comments(quiz_id, created_at);
CREATE INDEX idx_comments_user_id      ON comments(user_id);
