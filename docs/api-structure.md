# Backend API

The mobile app sends AI requests to the Express backend. AI routes require a
Firebase ID token and are rate-limited. Request and response shapes are
validated before the app uses generated content.

## Routes

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | No | Backend health check |
| `GET` | `/api/auth/me` | Yes | Verify a Firebase ID token |
| `POST` | `/api/ai/summary` | Yes | Generate a structured summary |
| `POST` | `/api/ai/quiz` | Yes | Generate a multiple-choice quiz |
| `POST` | `/api/ai/transcribe` | Yes | Transcribe a short audio recording |
| `POST` | `/api/ai/plan` | Yes | Suggest dated revision sessions for supplied topics and constraints |

All errors use `{ "error": { "status": number, "message": string } }`.
Provider keys, Firebase credentials, and internal stack traces are not returned
to the mobile client.

## Study-plan request

```json
{
  "topics": ["Cell structure", "Genetics"],
  "startDate": "2026-12-04",
  "examDate": "2026-12-18",
  "availableMinutesPerDay": 90
}
```

The backend returns `{ "plan": { "sessions": [...] } }`. Each session has a
`date`, `title`, `topic`, and `durationMinutes`. Dates/topics and total daily
minutes are checked against the request. The app lets the user edit or remove
suggestions before saving them as planner sessions.

## Authentication and limits

- Send `Authorization: Bearer <Firebase_ID_token>`.
- All `/api/ai/*` calls share the configured AI rate limiter.
- Gemini calls use a backend timeout, limited retries for transient errors,
  and a fallback model for temporary service failures.
- Production must use HTTPS and a specific CORS allowlist.

See the validators, controllers, and service code under
[`apps/backend/src`](../apps/backend/src) for field-level limits.
