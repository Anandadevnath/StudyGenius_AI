# System architecture

StudyGenius AI is a cross-platform Expo app with a secure server-side AI
integration. Authenticated users manage notes, summaries, quizzes, planner
sessions, and local reminders. Firestore and Cloudinary are the cloud data/file
services; SQLite keeps selected records and pending sync work available on the
device.

```text
Mobile UI (Expo Router)
        │
        ├── Zustand stores ── Firebase Auth / Firestore / Cloudinary
        ├── SQLite offline cache and operation intents
        ├── Expo Audio and local notifications
        └── Firebase ID token ── Express API ── Gemini
```

The app/backend integrations and security rules are present in the repository.
Runtime verification depends on cloud resources and environment credentials.
The app must not be treated as production-ready until Firebase Auth, the
default Firestore database, Firebase Storage, Cloudinary preset, Gemini access,
and the backend host are configured and exercised with a release build.

Detailed records and ownership fields: [data model](architecture/data-model.md).
API routes: [backend API](api-structure.md). Setup: [environment](environment-setup.md)
and [Firebase](firebase-setup.md).
