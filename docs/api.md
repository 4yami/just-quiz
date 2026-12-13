# API Reference

Base URL: `http://localhost:3000/api` (development) or the same origin as the app.

The API is implemented with Nitro server routes under `server/api/quizzes/` and `server/api/auth/`, and backed by the SQLite repository.

## Endpoints

| Method | Route | Description |
|---|---|---|
| GET | `/api/quizzes` | List every quiz, newest first |
| POST | `/api/quizzes` | Create a quiz |
| GET | `/api/quizzes/:id` | Read one quiz by full UUID |
| PUT | `/api/quizzes/:id` | Replace a quiz's content |
| DELETE | `/api/quizzes/:id` | Delete a quiz |
| GET | `/api/quizzes/short/:prefix` | Resolve a quiz by an ID prefix |
| GET | `/api/quizzes/:id/comments` | List a quiz's comments, oldest first |
| POST | `/api/quizzes/:id/comments` | Post a comment (login required) |
| DELETE | `/api/quizzes/:id/comments/:commentId` | Delete your own comment (login required) |
| POST | `/api/auth/login` | Log in and set a session cookie |
| POST | `/api/auth/register` | Create an account, log it in, and set a session cookie |
| POST | `/api/auth/logout` | Log out and clear the session cookie |
| GET | `/api/auth/me` | Return the current user, or `null` |

## Quiz payload

```json
{
  "title": "World Capitals Quiz",
  "description": "Test your geography knowledge!",
  "questions": [
    {
      "type": "single",
      "text": "What is the capital of France?",
      "choices": ["Paris", "London", "Berlin", "Madrid"],
      "correctIndices": [0],
      "explanation": "Paris is the capital of France."
    },
    {
      "type": "short_answer",
      "text": "What is the capital of Australia?",
      "acceptedAnswers": ["Canberra", "canberra"],
      "explanation": "Canberra is the capital of Australia, not Sydney."
    }
  ]
}
```

### Question types

| Type | Required fields |
|---|---|
| `single` | `choices` (>= 2), `correctIndices` (exactly one index) |
| `multiple` | `choices` (>= 2), `correctIndices` (>= 1 index) |
| `true_false` | `correctIndices`; `choices` optional and defaults to `["True","False"]` |
| `short_answer` | `acceptedAnswers` (>= 1 non-blank string) |

`explanation` is optional. `id`, timestamps, and missing defaults are filled in by the server.

## Create

```bash
curl -X POST http://localhost:3000/api/quizzes \
  -H 'content-type: application/json' \
  -d '{
    "title": "Smoke",
    "questions": [
      { "type": "single", "text": "Q", "choices": ["A","B"], "correctIndices": [0] }
    ]
  }'
```

`201 Created`

```json
{ "id": "2d98206c-cf4c-453a-8d7a-3e46b32f78ae" }
```

## Read

```bash
curl http://localhost:3000/api/quizzes/2d98206c-cf4c-453a-8d7a-3e46b32f78ae
```

```json
{
  "id": "2d98206c-cf4c-453a-8d7a-3e46b32f78ae",
  "title": "Smoke",
  "description": "",
  "createdAt": 1793873734834,
  "updatedAt": 1793873734834,
  "questions": [
    {
      "id": "86d445de-2814-4829-aa0e-95e09e600199",
      "type": "single",
      "text": "Q",
      "explanation": "",
      "choices": ["A", "B"],
      "correctIndices": [0],
      "acceptedAnswers": []
    }
  ]
}
```

## Update

`PUT` is a **full replacement** of the quiz content. The client adapter merges partial editor changes before sending the request.

```bash
curl -X PUT http://localhost:3000/api/quizzes/<id> \
  -H 'content-type: application/json' \
  --data-binary @quiz.json
```

`200 OK` → `{ "id": "<id>" }`

## Delete

```bash
curl -X DELETE http://localhost:3000/api/quizzes/<id>
```

`204 No Content` on success; `404` when the quiz does not exist. Cascade deletes remove questions, choices, accepted answers, and comments.

## Short-ID lookup

```bash
curl http://localhost:3000/api/quizzes/short/2d98206c
```

Returns the quiz whose UUID starts with the supplied prefix, or `404`.

## Comments

Comments are flat and belong to a quiz. Anyone can read them; posting and
deleting requires a valid session cookie. The author is always taken from the
session, never from the request body. Bodies are plain text, trimmed, and limited
to 1,000 characters.

### List comments

```bash
curl http://localhost:3000/api/quizzes/<quiz-id>/comments
```

`200 OK`

```json
[
  {
    "id": "1e9d6f2a-1f5d-4a86-9c47-6f1f0f5c2b3e",
    "quizId": "2d98206c-cf4c-453a-8d7a-3e46b32f78ae",
    "author": { "id": "11111111-1111-4111-8111-111111111111", "username": "ada" },
    "body": "Tricky question, but the explanation helped.",
    "createdAt": 1793873800000,
    "updatedAt": 1793873800000
  }
]
```

Returns `[]` when the quiz exists but has no comments, and `404` when the quiz
does not exist.

### Post a comment

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/quizzes/<quiz-id>/comments \
  -H 'content-type: application/json' \
  -d '{"body":"Great practice quiz!"}'
```

`201 Created` returns the full comment object shown above.

| Status | Meaning |
|---|---|
| 400 | `{ "errors": ["Comment cannot be empty."] }` |
| 401 | No valid session |
| 404 | Quiz not found |

### Delete a comment

```bash
curl -b cookies.txt -X DELETE http://localhost:3000/api/quizzes/<quiz-id>/comments/<comment-id>
```

`204 No Content` on success. Returns `401` without a session, `403` when the
comment belongs to another user, and `404` when the comment does not exist or
belongs to another quiz.

## Errors

| Status | Body | Meaning |
|---|---|---|
| 400 | `{ "errors": ["Question 1: needs at least 2 \"choices\"."] }` | Validation or normalisation failed; nothing was written |
| 401 | `{ "statusCode": 401, "statusMessage": "Authentication required" }` | Comment write attempted without a valid session |
| 403 | `{ "errors": ["You can only delete your own comments."] }` | Attempted to delete another user's comment |
| 404 | `{ "statusCode": 404, "statusMessage": "Quiz not found" }` or `{ "errors": ["Comment not found."] }` | Unknown quiz, ID prefix, or comment |
| 409 | `{ "errors": ["An account with this email already exists."] }` | Registration conflict; nothing was written |
| 500 | `{ "statusCode": 500, ... }` | Unexpected server/database error |

Validation runs after normalisation, so missing `type` and missing true/false choices are accepted, while empty titles, blank choices, out-of-range indices, and missing accepted answers are rejected.

## Authentication

Login is optional: guests can still browse, create, edit, play, and delete
quizzes. A successful login stores a random session token in SQLite and sets an
`httpOnly`, `SameSite=Lax` cookie named `justquiz_session` (7 days by default;
override with `JUSTQUIZ_SESSION_TTL_DAYS`).

### Log in

```bash
curl -i -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"ada@example.com","password":"password123"}'
```

`200 OK`

```json
{
  "user": {
    "id": "11111111-1111-4111-8111-111111111111",
    "email": "ada@example.com",
    "username": "ada",
    "createdAt": 1796616450257
  }
}
```

The email lookup is case-insensitive. Invalid input returns `400 { "errors": [...] }`;
an unknown email or a wrong password returns `401 { "errors": ["Invalid email or password."] }`.
The message is deliberately identical in both cases so the API does not reveal
whether an account exists.

### Register

```bash
curl -i -c cookies.txt -X POST http://localhost:3000/api/auth/register \
  -H 'content-type: application/json' \
  -d '{"username":"ada","email":"ada@example.com","password":"p@ss w0rd!"}'
```

`201 Created`. The account is saved in the SQLite `users` table with the password
hashed by scrypt, and the response and session cookie are the same as for a login,
so the new account is logged in immediately.

```json
{
  "user": {
    "id": "11111111-1111-4111-8111-111111111111",
    "email": "ada@example.com",
    "username": "ada",
    "createdAt": 1796616450257
  }
}
```

| Field | Rule |
|---|---|
| `username` | Required after trimming; at most 32 characters. Shown in the header once logged in |
| `email` | Required and must be a valid address. Trimmed and lowercased exactly like the login lookup |
| `password` | At least 6 characters. Any characters are allowed, and it is stored verbatim (never trimmed) |

Invalid input returns `400 { "errors": [...] }` listing every problem at once. An
email or username that is already registered — compared case-insensitively —
returns `409 { "errors": ["An account with this email already exists."] }` or
`{ "errors": ["This username is already taken."] }` (both when both are taken),
and nothing is written.

### Current user

```bash
curl -b cookies.txt http://localhost:3000/api/auth/me
```

`200 OK` → `{ "user": { ... } }`, or `{ "user": null }` for a guest or an expired session.

### Log out

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/auth/logout
```

`204 No Content`. The session row is deleted server-side, so the token cannot be
reused, and the cookie is cleared.

## Health check

There is no dedicated health route; `GET /api/quizzes` doubles as one and returns `[]` for an empty database.
