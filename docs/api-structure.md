# API Structure

> **Status:** `GET /api/health`, `GET /api/auth/me`, and `POST /api/ai/summary`
> are implemented. Quiz and plan endpoints are planned.

## Base URL

- Local: `http://localhost:4000` (configurable via `PORT`).
- The mobile client reads it from `EXPO_PUBLIC_API_BASE_URL`.

## Implemented today

| Method | Path | Auth | Response |
| --- | --- | --- | --- |
| GET | `/api/health` | none | `200 { status: "ok", service, timestamp }` |
| GET | `/api/auth/me` | Firebase ID token | `200 { user: { uid, email } }`; `401` when unauthenticated |
| POST | `/api/ai/summary` | Firebase ID token | `200 { summary: { title, executiveSummary, keyPoints[], definition? } }`; `400` validation; `401` auth; `429` rate limit; `502` AI errors |
| GET | `/` | none | `200 { service, docs }` |
| * | `/api/*` (unknown) | none | `404 { error: { status, message } }` |

All responses are JSON. Errors follow `{ error: { status, message } }`.

`GET /api/auth/me` is an authenticated probe that exercises the ID-token
verification path end to end without exposing a feature. It returns `401` for
a missing, malformed, invalid or expired token, and `500` (without secrets)
when the Admin SDK is misconfigured.

`POST /api/ai/summary` generates a structured summary from study content.
Request body (Zod-validated):
```json
{
  "title": "optional, max 200 chars",
  "content": "required, 1-50000 chars",
  "style": "optional: 'concise' | 'comprehensive'"
}
```
Response body:
```json
{
  "summary": {
    "title": "string",
    "executiveSummary": "string",
    "keyPoints": [{ "n": 1, "title": "string", "body": "string", "chips?": "string[]", "formula?": "string" }],
    "definition?": { "term": "string", "body": "string" }
  }
}
```
Rate limit: `AI_RATE_LIMIT_MAX` requests per `AI_RATE_LIMIT_WINDOW_MS` (default 20/10min).

## Planned endpoints (not implemented)

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/api/ai/quiz` | Firebase ID token | Generate a multiple-choice quiz. |
| POST | `/api/ai/plan` | Firebase ID token | Suggest a study plan. |

These routes will be mounted under `/api` and guarded by the auth middleware
(`src/middleware/auth.js`, which now verifies Firebase ID tokens), rate
limiting (`src/middleware/rateLimit.js`), and Zod input validation
(`src/validators/`).

## Conventions

- **Auth**: `Authorization: Bearer <Firebase ID token>`; the backend verifies
  it and derives the user UID.
- **Validation**: request bodies validated with Zod; AI responses validated
  before returning.
- **Errors**: centralized in `src/middleware/errorHandler.js`; production
  responses never leak stack traces or secrets.
- **Rate limits**: applied to the whole `/api` surface; AI endpoints will be
  stricter.

## Code map

| Concern | Location |
| --- | --- |
| App factory | `apps/backend/src/app.js` |
| Server/listener | `apps/backend/src/server.js` |
| Routes | `apps/backend/src/routes/` |
| Controllers | `apps/backend/src/controllers/` |
| Services (Gemini) | `apps/backend/src/services/` |
| Validators | `apps/backend/src/validators/` |
| Middleware | `apps/backend/src/middleware/` |

## Request/Response examples

**Request:**
```bash
curl -X POST http://localhost:4000/api/ai/summary \
  -H "Authorization: Bearer <Firebase_ID_token>" \
  -H "Content-Type: application/json" \
  -d '{"content":"Raft is a consensus algorithm...", "style":"concise"}'
```

**Success (200):**
```json
{
  "summary": {
    "title": "Raft Consensus Overview",
    "executiveSummary": "Raft ensures consistency...",
    "keyPoints": [
      { "n": 1, "title": "Leader Election", "body": "Randomized timeouts prevent split votes...", "chips": ["150-300ms", "heartbeat"] },
      { "n": 2, "title": "Log Replication", "body": "Majority quorum commits entries...", "formula": "Q = ⌊N/2⌋ + 1" }
    ],
    "definition": { "term": "Quorum", "body": "Majority subset (N/2+1) ensuring consistency..." }
  }
}
```

**Validation error (400):**
```json
{ "error": { "status": 400, "message": "content: Study content is required." } }
```

**AI rate limited (429):**
```json
{ "error": { "status": 429, "message": "Too many AI requests. Please wait a moment and try again." } }
```