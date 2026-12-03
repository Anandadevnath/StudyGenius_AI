# StudyGenius AI

StudyGenius AI is a cross-platform student study app for organizing materials,
creating AI revision resources, planning study sessions, and tracking quiz
progress. AI output is a study aid and should be checked against course
materials.

## Project status

The repository now contains the Expo app, Express AI backend, authenticated
summary/quiz/transcription/study-plan endpoints, user-scoped Firebase services,
Cloudinary uploads, SQLite-backed offline recovery, local reminders, and mobile
unit/component tests. Live cloud operation and course submission are not yet
verified: the Firebase project must have its default Firestore database and
Storage configured, security rules published, Cloudinary configured, and the
backend supplied with Firebase Admin and Gemini credentials. A prior app log
reported that Firestore `(default)` did not exist; check Firebase Console before
testing account data or plans.

See the [completion tracker](docs/project-completion.md) for evidence still
needed for the course deliverables.

## Current app features

- Email/password registration and sign-in, persistent Firebase session,
  password reset, profile name editing, and sign-out.
- Study library with PDF, DOCX, TXT, and image uploads; validation, progress,
  search/filter/sort, rename/delete, and local pending-sync recovery.
- AI summaries and quizzes through the authenticated backend; summaries can
  be saved, and quiz results feed progress history.
- Planner sessions with completion/reminder controls, local notifications,
  and AI-generated study-plan suggestions that users can review/edit before
  saving.
- Per-user SQLite caching and AsyncStorage-backed profile preferences.
- In-app microphone recording for AI transcription; the app does not depend on
  a keyboard microphone.

## Repository layout

```text
apps/mobile/       Expo Router mobile/web app and Firebase client services
apps/backend/      Express API, Firebase token verification, Gemini services
docs/              Setup, architecture, state-management, testing, and delivery
firestore.rules    User-scoped Firestore access rules
storage.rules      Firebase Storage rules (the app's study-file upload service
                   currently uses Cloudinary)
```

## Requirements

- Node.js 22.13 or newer and npm.
- Expo Go for supported development flows; Android SDK/JDK 17 for local native
  builds. iOS simulator builds require macOS/Xcode.
- Firebase project and Cloudinary account for cloud-backed account and upload
  flows; Gemini API key and Firebase Admin credentials for the backend.

## Setup

```bash
npm install
cp apps/mobile/.env.example apps/mobile/.env
cp apps/backend/.env.example apps/backend/.env
```

Fill in the mobile Firebase client values, Cloudinary cloud name/upload preset,
and backend URL in `apps/mobile/.env`. Fill in `GEMINI_API_KEY`,
`GEMINI_MODEL`, `FIREBASE_PROJECT_ID`, and a Firebase Admin credential path in
`apps/backend/.env`. Keep the service-account file outside this repository.
Never put Gemini or Admin credentials in the mobile environment.

Follow [Firebase setup](docs/firebase-setup.md) to create the default Firestore
database, enable Auth and Storage, and publish the checked-in rules. Follow
[environment setup](docs/environment-setup.md) for networking and device
configuration.

## Run

```bash
# Start mobile and backend together
npm run dev

# Or separately
npm run dev:mobile
npm run dev:backend
```

When changing native packages or Expo configuration, restart Metro with a
cleared cache:

```bash
cd apps/mobile
npx expo start -c
```

## Quality checks

```bash
npm run lint
npm run test:mobile
npm run test:backend
```

Backend route tests use a local HTTP listener. In restricted environments that
block loopback binding, run them in a normal local terminal and record that
environment limitation in the testing report.

## Security

- `EXPO_PUBLIC_*` settings are public client configuration only.
- Gemini and Firebase Admin credentials belong only in the backend environment.
- AI routes require verified Firebase ID tokens, request validation, rate
  limits, and safe error responses.
- Firestore records and Cloudinary folders are scoped to the signed-in UID.
- Publish and review Firebase/Cloudinary access rules before release; repository
  rules do not apply until deployed.

## Project documentation

- [Architecture](docs/architecture/README.md)
- [Data model](docs/architecture/data-model.md)
- [State-management plan](docs/state-management-plan.md)
- [API](docs/api-structure.md)
- [Security](docs/security.md)
- [Completion tracker](docs/project-completion.md)
- [Screenshots](docs/screenshots/README.md)
- [Final-report outline](docs/final-report-outline.md)

## Team

| Name | ID | Planned role |
| --- | --- | --- |
| Ananda Dev Nath | 222002112 | Team lead, backend |
| Rafshia Mahbuba Ayshe | 241012512 | UI/UX, frontend, QA |

The course proposal notes the two-person team needs written instructor
approval. Confirm and retain that approval before submission.
