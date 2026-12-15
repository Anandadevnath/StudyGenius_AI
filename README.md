<div align="center">

# 🎓 StudyGenius AI

**Turn your study notes into AI summaries, quizzes and study plans, all in one mobile app.**

![Expo](https://img.shields.io/badge/Expo-58-000020?logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React%20Native-0.88-20232A?logo=react&logoColor=61DAFB)
![Firebase](https://img.shields.io/badge/Firebase-Auth%20%2B%20Firestore-FFCA28?logo=firebase&logoColor=black)
![Gemini](https://img.shields.io/badge/Google-Gemini-4285F4?logo=googlegemini&logoColor=white)
![Node](https://img.shields.io/badge/Node.js-22.13%2B-339933?logo=nodedotjs&logoColor=white)
![Platform](https://img.shields.io/badge/Platform-Android-3DDC84?logo=android&logoColor=white)

[Features](#-features) · [Quick start](#-getting-started) · [Architecture](#-architecture) · [Testing](#-testing) · [Team](#-team)

</div>

> CSE 464 (Mobile Application Development) course project, built with Expo (React Native) and Firebase. An Express backend calls Google Gemini so the AI key never reaches the phone.

## ✨ At a glance

| 📚 Capture | 🤖 Understand | 📅 Plan | 📈 Track |
| --- | --- | --- | --- |
| Photograph or upload notes | AI summaries and quizzes | Study sessions and AI plans | Streaks, mastery and history |

## 📑 Contents

- [Features](#-features)
- [Tech stack](#-tech-stack)
- [Architecture](#-architecture)
- [Getting started](#-getting-started)
- [Testing](#-testing)
- [Project structure](#-project-structure)
- [Security](#-security)
- [Documentation](#-documentation)
- [Team](#-team)
- [Known limitations](#-known-limitations)
- [Roadmap](#-roadmap)
- [License](#-license)

## ✨ Features

| Area | Capabilities |
| --- | --- |
| 🔐 Authentication | Email and password sign-up and sign-in, persistent sessions, password reset, profile editing, sign-out |
| 📚 Study library | Upload photos of notes (JPG, PNG, WEBP) from the camera or gallery; search, filter, sort, grid or list view, rename, save, multi-select delete, full-screen photo viewer |
| 📝 AI summaries | Summaries from typed, pasted, spoken or saved text; copy, share, save for later, or turn a summary into a quiz |
| ❓ AI quizzes | Multiple-choice quizzes from a topic, pasted text or library photos; retake, practise missed questions; results feed the Progress tab |
| 🎙 Voice input | Record speech in the app and transcribe it with Gemini |
| 📅 Study planner | Daily sessions with completion and reminders; AI-generated study plan from an exam date, editable before saving |
| 📈 Progress | Study streaks, weekly chart, subject mastery, quiz history and achievements |
| 🔔 Reminders | Local notifications for a daily study reminder and for individual planner sessions |
| 📴 Offline support | Per-user SQLite cache, cache-first loading, recovery of interrupted uploads |
| 🎨 Design | Light and dark themes in the "Cognitive Luminary" design system (indigo and cyan, Plus Jakarta Sans and Inter) |

### Device features

- Camera and photo library (`expo-image-picker`)
- Microphone (`expo-audio`) for speech transcription
- Local notifications (`expo-notifications`)
- Local database (`expo-sqlite`) and key-value storage (AsyncStorage)
- Native date and time pickers (`@react-native-community/datetimepicker`)

## 🧰 Tech stack

| Layer | Technology |
| --- | --- |
| Mobile | Expo 58, React Native 0.88, React 19.3, Expo Router 58 |
| State management | Zustand 5 |
| Local storage | expo-sqlite, AsyncStorage |
| Cloud | Firebase JS SDK 13 (Authentication, Firestore), Cloudinary (image uploads) |
| Backend | Node.js 22.13 or later, Express 5, Zod 4, Helmet, express-rate-limit, pino |
| AI | Google Gemini through `@google/genai` |
| Backend authentication | Firebase Admin 14 (ID token verification) |
| Testing | Jest 30, jest-expo, Supertest |
| Tooling | ESLint 9, Prettier, GitHub Actions, EAS Build |

The codebase is plain JavaScript: ES modules on mobile and CommonJS on the backend.

## 🏗 Architecture

```mermaid
flowchart LR
    App["📱 Mobile app<br/>Expo Router + Zustand"]
    App -->|Firebase SDK| FB["🔥 Firebase<br/>Auth + Firestore"]
    App -->|upload| CL["☁️ Cloudinary<br/>note images"]
    App --> DB[("💾 SQLite cache<br/>offline")]
    App -->|ID token| API["🖥 Express backend"]
    API -->|verify token| FB
    API --> AI["✨ Google Gemini"]
```

- The mobile app talks to Firebase directly. The backend exists only to keep the Gemini key private and to verify Firebase ID tokens.
- On mobile the layers are: screens, then Zustand stores (`src/stores`), then services (`src/services`). Screens never call Firebase directly.
- Backend request flow: Helmet, CORS, JSON parser, logger, rate limiter, `/api` router, `requireAuth`, Zod validation, controller, Gemini service.
- Firestore rules restrict every document to its owner (`ownerUid == request.auth.uid`).

### API

All `/api/ai/*` routes require an `Authorization: Bearer <Firebase ID token>` header.

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| GET | `/api/auth/me` | Current user from the token |
| POST | `/api/ai/summary` | Summarise study text |
| POST | `/api/ai/quiz` | Generate a quiz |
| POST | `/api/ai/transcribe` | Transcribe audio |
| POST | `/api/ai/plan` | Generate a study plan |

See [docs/architecture](docs/architecture/README.md), the [data model](docs/architecture/data-model.md) and the [API reference](docs/api-structure.md) for more detail.

## 🚀 Getting started

### Prerequisites

- Node.js 22.13 or later (see `.nvmrc`) and npm
- A Firebase project with Authentication and Firestore enabled
- A Cloudinary account with an unsigned upload preset
- A Gemini API key
- A Firebase service account, or Application Default Credentials, for the backend
- An Android device or emulator (Android SDK and JDK 17 are needed only for local native builds)

### Install

```bash
git clone <repository-url>
cd StudyGenius_AI
npm install
cp apps/mobile/.env.example apps/mobile/.env
cp apps/backend/.env.example apps/backend/.env
```

### Environment variables

**`apps/mobile/.env`** holds public values only. They are bundled into the app.

| Variable | Description |
| --- | --- |
| `EXPO_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_STORAGE_BUCKET`, `_MESSAGING_SENDER_ID`, `_APP_ID` | Firebase web app configuration |
| `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME`, `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | Cloudinary uploads |
| `EXPO_PUBLIC_API_BASE_URL` | Backend URL: `localhost` (web or iOS), `10.0.2.2` (Android emulator), your LAN IP (physical device), or the deployed URL |

**`apps/backend/.env`** holds private values. Never commit it.

| Variable | Description |
| --- | --- |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini access |
| `FIREBASE_PROJECT_ID` | Required to verify ID tokens |
| `FIREBASE_SERVICE_ACCOUNT_PATH` or `GOOGLE_APPLICATION_CREDENTIALS` | Firebase Admin credentials (keep the file outside the repository) |
| `PORT`, `ALLOWED_ORIGINS`, `RATE_LIMIT_*`, `AI_RATE_LIMIT_*`, `LOG_LEVEL` | Server tuning |

### Firebase configuration

1. Create the default Firestore database and enable the Email/Password sign-in method.
2. Deploy the rules from this repository:

   ```bash
   firebase deploy --only firestore:rules
   ```

3. For the full walkthrough see [docs/firebase-setup.md](docs/firebase-setup.md) and [docs/environment-setup.md](docs/environment-setup.md).

### Run

```bash
npm run dev            # mobile and backend together
npm run dev:mobile     # Expo only
npm run dev:backend    # backend only
```

After changing native packages or the Expo configuration, clear the Metro cache:

```bash
cd apps/mobile && npx expo start -c
```

### Build an Android APK

```bash
cd apps/mobile
npx eas-cli build --platform android --profile preview
```

Upload the `.env` values to the EAS environment first. `EXPO_PUBLIC_*` values are embedded at build time.

## 🧪 Testing

```bash
npm test                 # mobile and backend
npm run test:mobile
npm run test:backend
npm run lint
npm run format:check
```

Run a single file or test:

```bash
npm test --workspace apps/mobile -- __tests__/stores/notesStore.test.js
npm test --workspace apps/backend -- tests/auth.test.js -t "header is absent"
```

- **Mobile** (`apps/mobile/__tests__`): stores, validation, cache, library, planner, progress, toast and API tests.
- **Backend** (`apps/backend/tests`): auth, config, health, summary, quiz, transcription, study plan and Gemini service tests.
- **CI** (`.github/workflows/ci.yml`) runs install, lint and tests on pushes and pull requests to `main` and `dev`. No secrets are required.
- Backend route tests open a local HTTP listener. Run them in a normal terminal if your sandbox blocks loopback connections.

## 📁 Project structure

```text
apps/
  mobile/
    app/            Expo Router screens: (auth), (tabs), summary, quiz, legal
    src/
      components/   Shared UI (Button, Card, Input, Toast, ...)
      features/     Screen building blocks: dashboard, library, planner, progress, quiz, summary
      stores/       Zustand stores (auth, notes, ai, quiz, planner, profile settings)
      services/     api (backend calls), firebase, database (SQLite cache + schema), notifications
      theme/        Design tokens and ThemeProvider
    __tests__/      Jest tests, grouped like src: stores, services, features, utils, components
  backend/
    src/
      config/       Environment, Gemini, Firebase Admin
      middleware/   Auth, validation, error handler
      routes/       Health, auth, AI
      controllers/  AI controllers
      services/     Gemini and file-content services
      validators/   Zod schemas
    tests/          Jest and Supertest
docs/               Architecture, API, security and setup guides
firestore.rules     Owner-scoped Firestore rules
storage.rules       Firebase Storage rules (uploads currently use Cloudinary)
```

## 🔒 Security

- `EXPO_PUBLIC_*` values are public client configuration. The Gemini key and Firebase Admin credentials exist only in `apps/backend/.env`.
- AI routes require a verified Firebase ID token, Zod validation and rate limiting, and they return safe error responses (no stack traces in production).
- Every Firestore document carries `ownerUid`, and the rules block cross-user access and ownership changes.
- The repository rules take effect only after you deploy them.
- AI output is a study aid. Verify it against course material.

See [SECURITY.md](SECURITY.md) and [docs/security.md](docs/security.md).

## 📖 Documentation

- [Architecture](docs/architecture/README.md), [data model](docs/architecture/data-model.md) and [navigation](docs/architecture/navigation.md)
- [State-management plan](docs/state-management-plan.md)
- [API structure](docs/api-structure.md)
- [Firebase setup](docs/firebase-setup.md) and [environment setup](docs/environment-setup.md)
- [Security](docs/security.md)
- [Project completion tracker](docs/project-completion.md)
- [Final report outline](docs/final-report-outline.md)

## 👥 Team

| Name | ID | Role | GitHub |
| --- | --- | --- | --- |
| Ananda Dev Nath | 222002112 | Team lead, backend, Firebase, AI integration | [@Anandadevnath](https://github.com/Anandadevnath) |
| Rafshia Mahbuba Ayshe | 241012512 | UI/UX, frontend, QA | [@rafshiamahbuba](https://github.com/rafshiamahbuba) |

## 🚧 Known limitations

- Cloud features need the Firestore default database, the deployed rules and the Cloudinary preset. Without them sign-in works but data requests fail.
- The free-tier backend host sleeps when idle, so the first AI request after a pause can take about a minute.
- Gemini free-tier quotas can rate-limit heavy use.
- Uploads are limited to images (JPG, PNG, WEBP) up to 10 MB.
- iOS builds need macOS and Xcode and have not been tested.

## 🗺 Roadmap

- Push notifications and cloud-synced reminders
- Spaced-repetition flashcards generated from summaries
- Shared study groups and notes
- A full offline write queue with conflict handling
- Migration to TypeScript
- iOS release and store listing

## 📄 License

This is a course project and is not licensed for redistribution (`UNLICENSED`).
