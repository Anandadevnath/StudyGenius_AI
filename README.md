# StudyGenius AI

> Turn study notes into AI summaries, quizzes and study plans, all in one mobile app.

CSE 464 (Mobile Application Development) course project. Built with Expo (React Native), Firebase and a Gemini-powered Express backend.

<!-- TODO: replace with a real banner screenshot or GIF, e.g. docs/screenshots/banner.png -->
![StudyGenius AI banner](docs/screenshots/banner.png)

## Download

| Platform | Link |
| --- | --- |
| Android APK (preview build) | <!-- TODO: GitHub Releases / Google Drive link --> _add link_ |

Install steps: download the APK, allow "install from unknown sources" on the phone, open the file.
The backend runs on a free host and may take about a minute to wake on first use.

## Table of contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Security](#security)
- [Documentation](#documentation)
- [Team](#team)
- [Known issues](#known-issues)
- [Future work](#future-work)

## Features

| Area | What it does |
| --- | --- |
| Authentication | Email/password sign-up and sign-in, persistent session, password reset, profile name editing, sign-out |
| Study library | Upload PDF, DOCX, TXT and image notes; validation and progress; search, filter, sort, rename, delete |
| AI summaries | Backend-generated summaries of uploaded notes; save summaries for later |
| AI quizzes | Multiple-choice quizzes from notes or a topic; attempts are saved and feed progress |
| Voice transcription | Record speech in-app, transcribed by Gemini (no keyboard microphone needed) |
| Study planner | Sessions with completion and reminder controls; AI-generated study plan from an exam date, editable before saving |
| Progress | Streaks, weekly chart, mastery and quiz history |
| Reminders | Local study-reminder notifications |
| Offline support | Per-user SQLite cache, cache-first notes, pending-upload recovery |
| Theming | Light and dark mode, "Cognitive Luminary" design (indigo/cyan, Plus Jakarta Sans + Inter) |

<!-- TODO: add a screenshot per major screen under docs/screenshots/ and embed them here -->

### Device features used

- Microphone (`expo-audio`) for speech transcription
- Local notifications (`expo-notifications`) for study reminders
- File and image picker (`expo-document-picker`, `expo-image-picker`)
- Local database (`expo-sqlite`) and key-value storage (AsyncStorage)
- Native date picker (`@react-native-community/datetimepicker`)

## Tech stack

| Layer | Technology |
| --- | --- |
| Mobile | Expo 58, React Native 0.88, React 19.3, Expo Router 58 |
| State | Zustand 5 |
| Local storage | expo-sqlite, AsyncStorage |
| Cloud | Firebase JS SDK 13 (Auth, Firestore), Cloudinary (file uploads) |
| Backend | Node.js >= 22.13, Express 5, Zod 4, Helmet, express-rate-limit, pino |
| AI | Google Gemini via `@google/genai` |
| Auth on backend | Firebase Admin 14 (ID token verification) |
| Testing | Jest 30, jest-expo, React Native Testing Library, Supertest |
| Tooling | ESLint 9, Prettier, GitHub Actions CI, EAS Build |

The code is plain JavaScript (ES modules on mobile, CommonJS on backend).

## Architecture

```text
Mobile (Expo Router + Zustand)
   |-- Firebase JS SDK directly --> Auth, Firestore
   |-- Cloudinary upload ---------> study files
   |-- SQLite cache (offline)
   '-- Express backend ----------> Gemini API
         (verifies Firebase ID token)
```

- The mobile app talks to Firebase directly. The backend exists only to hold the Gemini key and verify Firebase ID tokens.
- Layering on mobile: screens -> Zustand stores (`src/stores`) -> services (`src/services`). Screens do not call Firebase directly.
- Backend request flow: helmet -> CORS -> JSON parser -> logger -> rate limiter -> `/api` router -> `requireAuth` -> Zod validation -> controller -> Gemini service.
- Firestore rules scope every document to its owner (`ownerUid == request.auth.uid`).

API routes (all `/api/ai/*` need `Authorization: Bearer <Firebase ID token>`):

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| GET | `/api/auth/me` | Current user from token |
| POST | `/api/ai/summary` | Summarise notes |
| POST | `/api/ai/quiz` | Generate quiz |
| POST | `/api/ai/transcribe` | Transcribe audio |
| POST | `/api/ai/plan` | Generate study plan |

More detail: [docs/architecture](docs/architecture/README.md), [data model](docs/architecture/data-model.md), [API](docs/api-structure.md).

## Getting started

### Prerequisites

- Node.js >= 22.13 (see `.nvmrc`) and npm
- A Firebase project (Auth and Firestore enabled)
- A Cloudinary account with an unsigned upload preset
- A Gemini API key
- A Firebase service account, or Application Default Credentials, for the backend
- Expo Go or an Android emulator/device (Android SDK and JDK 17 for local native builds)

### Install

```bash
git clone <your-repo-url>
cd StudyGenius_AI
npm install
cp apps/mobile/.env.example apps/mobile/.env
cp apps/backend/.env.example apps/backend/.env
```

### Configure environment

**`apps/mobile/.env`** (public values only, these are bundled into the app):

| Variable | Meaning |
| --- | --- |
| `EXPO_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_STORAGE_BUCKET`, `_MESSAGING_SENDER_ID`, `_APP_ID` | Firebase web app config |
| `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME`, `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | Cloudinary uploads |
| `EXPO_PUBLIC_API_BASE_URL` | Backend URL: `localhost` (web/iOS), `10.0.2.2` (Android emulator), LAN IP (physical device), or the deployed URL |

**`apps/backend/.env`** (private, never commit):

| Variable | Meaning |
| --- | --- |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini access |
| `FIREBASE_PROJECT_ID` | Required to verify ID tokens |
| `FIREBASE_SERVICE_ACCOUNT_PATH` or `GOOGLE_APPLICATION_CREDENTIALS` | Firebase Admin credential (keep the file outside the repo) |
| `PORT`, `ALLOWED_ORIGINS`, `RATE_LIMIT_*`, `AI_RATE_LIMIT_*`, `LOG_LEVEL` | Server tuning |

### Firebase setup

1. Create the default Firestore database and enable Email/Password auth.
2. Publish the checked-in rules:

   ```bash
   firebase deploy --only firestore:rules
   ```

3. Follow [docs/firebase-setup.md](docs/firebase-setup.md) and [docs/environment-setup.md](docs/environment-setup.md) for details.

### Run

```bash
npm run dev            # mobile + backend together
npm run dev:mobile     # Expo only
npm run dev:backend    # backend only
```

After changing native packages or Expo config, clear the Metro cache:

```bash
cd apps/mobile && npx expo start -c
```

### Build an APK

```bash
cd apps/mobile
npx eas-cli build --platform android --profile preview
```

Upload the `.env` values to the EAS environment first, since `EXPO_PUBLIC_*` values are baked in at build time.

## Testing

```bash
npm test                 # mobile + backend
npm run test:mobile
npm run test:backend
npm run lint
npm run format:check
```

Run a single file or test:

```bash
npm test --workspace apps/mobile -- __tests__/notesStore.test.js
npm test --workspace apps/backend -- tests/auth.test.js -t "header is absent"
```

- Mobile: stores, validation, cache, library, planner, progress and UI smoke tests (`apps/mobile/__tests__`).
- Backend: auth, config, health, summary, quiz, transcription, study-plan and Gemini service tests (`apps/backend/tests`).
- CI (`.github/workflows/ci.yml`) runs install, lint and tests on pushes and PRs to `main` and `dev`. No secrets needed.
- Backend route tests bind a local HTTP listener. Run them in a normal terminal if your sandbox blocks loopback.

Test results and coverage: <!-- TODO: paste final numbers --> _add before submission_.

## Project structure

```text
apps/
  mobile/
    app/           Expo Router screens: (auth), (tabs), summary/, quiz/
    src/
      components/  Shared UI (Button, Card, Input, Toast, ...)
      features/    Feature pieces: dashboard, library, planner, progress, quiz
      stores/      Zustand stores (auth, notes, ai, quiz, planner, profile)
      services/    api/ (backend calls), firebase/, database/ (SQLite), notifications/
      theme/       Design tokens and ThemeProvider
    __tests__/     Jest tests
  backend/
    src/
      config/      env, Gemini, Firebase Admin
      middleware/  auth, validation, error handler
      routes/      health, auth, ai
      controllers/ AI controllers
      services/    Gemini and file-content services
      validators/  Zod schemas
    tests/         Jest + Supertest
docs/              Architecture, API, security, setup, screenshots
firestore.rules    Owner-scoped Firestore rules
storage.rules      Firebase Storage rules (uploads currently use Cloudinary)
```

## Security

- `EXPO_PUBLIC_*` values are public client config only. Gemini and Firebase Admin credentials live only in `apps/backend/.env`.
- AI routes require a verified Firebase ID token, Zod validation, rate limits and safe error responses (no stack traces in production).
- Firestore documents carry `ownerUid`, and rules block cross-user access and ownership changes.
- Repository rules take effect only after deployment. See [SECURITY.md](SECURITY.md) and [docs/security.md](docs/security.md).
- AI output is a study aid. Check it against course material.

## Documentation

- [Architecture](docs/architecture/README.md) and [data model](docs/architecture/data-model.md)
- [Navigation](docs/architecture/navigation.md)
- [State-management plan](docs/state-management-plan.md)
- [API structure](docs/api-structure.md)
- [Firebase setup](docs/firebase-setup.md) and [environment setup](docs/environment-setup.md)
- [Security](docs/security.md)
- [Completion tracker](docs/project-completion.md)
- [Final-report outline](docs/final-report-outline.md)
- Figma design: <!-- TODO: add View link --> _add link_

## Team

| Name | ID | Role | GitHub |
| --- | --- | --- | --- |
| Ananda Dev Nath | 222002112 | Team lead, backend, Firebase, AI integration | [@Anandadevnath](https://github.com/Anandadevnath) |
| Rafshia Mahbuba Ayshe | 241012512 | UI/UX, frontend, QA | <!-- TODO: add profile --> _add link_ |

## Known issues

- Cloud features need the Firebase default Firestore database, rules and Cloudinary preset configured. Without them, sign-in works but data calls fail.
- The free-tier backend host sleeps when idle, so the first AI request can be slow.
- Gemini free-tier quotas can rate-limit heavy use.
- iOS builds need macOS and Xcode and are untested.
- Only the Home tab quick actions still use mock data.

## Future work

- Push notifications and cloud-synced reminders
- Spaced-repetition flashcards from summaries
- Shared study groups and notes
- Full offline write queue with conflict handling
- Migration to TypeScript
- iOS release and store listing

## License

Course project, not licensed for redistribution (`UNLICENSED`).
