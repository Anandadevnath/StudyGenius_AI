# Backend services

- `geminiService.js` generates and validates summaries, quizzes, speech
  transcripts, and study-plan suggestions. It applies timeouts, limited
  transient retries, and fallback-model handling.
- `fileContent.js` reads supported study files used by quiz generation.

Provider credentials are read from the backend environment and never sent to
the mobile client. Study-plan output is checked against the user's topics,
date range, and daily time limit before it is returned.
