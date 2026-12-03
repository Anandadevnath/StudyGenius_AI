# Architecture

The repository contains an Expo Router client, Zustand stores, Firebase client
services, a local SQLite cache, local notification scheduling, and an Express
AI backend. Firebase Authentication identifies users; Firestore and Cloudinary
hold user-scoped cloud records and study files; Gemini requests go through the
authenticated backend.

```text
Expo mobile app
  ├── Zustand feature stores
  ├── Firebase Auth ── Firestore
  ├── Cloudinary uploads
  ├── SQLite cache + pending sync intents
  ├── Local study reminders
  └── Authenticated Express API ── Gemini
```

The app and backend code are implemented in this repository. Live cloud use
still depends on provisioning Firebase (including its default Firestore
database and Storage bucket), publishing the checked-in rules, configuring
Cloudinary, and running the backend with Firebase Admin and Gemini credentials.

## Trust boundaries

- Firebase client configuration is public; provider keys and Admin credentials
  remain on the backend.
- Firestore and Storage rules limit access to authenticated owners.
- The backend verifies Firebase ID tokens, validates request bodies, applies
  rate limits, and validates generated AI output.
- The mobile app keeps selected data and pending changes in a per-user local
  cache; cloud synchronization can only be confirmed against a configured
  project.

See [data-model.md](./data-model.md), [API routes](../api-structure.md), and
[security.md](../security.md) for details.
