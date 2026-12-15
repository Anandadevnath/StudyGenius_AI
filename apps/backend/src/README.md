# Backend source

The Express backend verifies Firebase ID tokens and brokers Gemini requests.

- `config/` — environment, Firebase Admin, and Gemini client setup.
- `middleware/` — authentication, rate limits, and safe error handling.
- `routes/` — health, auth, and authenticated AI routes.
- `controllers/` — thin request/response handlers.
- `prompts/` — summary, quiz, and study-plan prompts.
- `services/` — provider calls, retries, output validation, file handling.
- `validators/` — Zod request and response schemas, plus study-plan scope checks.
- `utils/` — structured logger and shared `HttpError`.

Configure the private variables using [`../.env.example`](../.env.example).
