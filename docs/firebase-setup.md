# Firebase Setup

> **Status:** Firebase client and Admin integrations are implemented. The app
> has previously logged that the project's default Firestore database does
> not exist, so cloud persistence must be confirmed in Firebase Console.

## 1. Create the Firebase project

1. In the [Firebase console](https://console.firebase.google.com), open the
   configured project or create one if it does not exist.
2. Register a **Web app** (`</>`), and copy the client config values:
   `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`,
   `appId`.

## 2. Configure the mobile app

Copy `apps/mobile/.env.example` to `apps/mobile/.env` and fill in:

```
EXPO_PUBLIC_FIREBASE_API_KEY=...
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=...
EXPO_PUBLIC_FIREBASE_PROJECT_ID=...
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=...
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
EXPO_PUBLIC_FIREBASE_APP_ID=...
```

These six values are **public client configuration** — safe in the app bundle.

## 3. Enable services

- **Authentication**: enable the Email/Password provider (proposal §5.1).
- **Cloud Firestore**: create the default database if it is missing, select a
  region, and publish `firestore.rules` from this repository.
- **Firebase Storage**: study-file uploads currently use Cloudinary. Enable
  Firebase Storage only if another feature needs it or uploads are migrated.

## 4. Security rules

Firestore rules are the real boundary because the app uses the Firebase client
SDK directly. The Storage rules apply only to Firebase Storage; the current
study-file upload path is Cloudinary.

- [`firestore.rules`](../firestore.rules) — all seven collections; reads/writes
  require `resource.data.ownerUid == request.auth.uid` (creates require
  `request.resource.data.ownerUid == request.auth.uid`); `users/{uid}` is keyed
  by uid; everything else is denied.
- [`storage.rules`](../storage.rules) — files under `notes/{uid}/...`; owner only,
  10 MB max, allowed content types matching the client validation.

Apply them with **either**:

1. **Firebase console (manual, no CLI):** Firestore Database → **Rules** → paste
   `firestore.rules` → **Publish**; then Storage → **Rules** → paste
   `storage.rules` → **Publish**.
2. **Firebase CLI:**
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase deploy --only firestore:rules,storage:rules --project <your-project-id>
   ```
   (`firebase.json` at the repo root already points at both rule files.)

## 5. Backend Admin credentials

The backend verifies Firebase ID tokens with the Admin SDK. Provide
credentials **without committing them**:

- **Preferred**: download a service-account JSON, keep it **outside the repo**,
  and set `FIREBASE_SERVICE_ACCOUNT_PATH` in `apps/backend/.env`.
- **Alternative**: Application Default Credentials via
  `GOOGLE_APPLICATION_CREDENTIALS`.

> Never commit a service-account JSON. The pattern
> `*serviceAccount*.json` is git-ignored as a safety net. Do not generate fake
> credentials during setup.

## Plan caveat

Some Firebase **Storage** configurations and **Cloud Functions** may require
the paid **Blaze** plan (proposal §7). A free-tier Node.js host is the default
backend plan.

## Data model

Current record shapes and owner fields are documented in
[architecture/data-model.md](./architecture/data-model.md).
