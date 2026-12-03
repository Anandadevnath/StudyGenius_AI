# StudyGenius AI data model

This document describes the current client and cloud record shapes. Firebase
services must be provisioned and the rules in the repository published before
cloud-backed flows can be verified end to end.

## Cloud records

All user-owned records include `ownerUid`; queries are scoped to the signed-in
Firebase UID. Firestore rules are maintained in [`../../firestore.rules`](../../firestore.rules).

| Collection | Document ID | Main fields | Owner rule |
| --- | --- | --- | --- |
| `users` | Firebase UID | `uid`, `displayName`, `email`, `createdAt`, profile metadata | Document ID must equal signed-in UID |
| `notes` | generated note ID | `ownerUid`, `title`, `filePath`, `downloadUrl`, `fileType`, `size`, `status`, timestamps | `ownerUid` must equal signed-in UID |
| `summaries` | generated summary ID | `ownerUid`, `title`, `summaryData`, `createdAt` | `ownerUid` must equal signed-in UID |
| `quizzes` | generated quiz ID | `ownerUid`, `title`, `questions`, `createdAt` | `ownerUid` must equal signed-in UID |
| `quizAttempts` | generated attempt ID | `ownerUid`, `quizId`, `answers`, `score`, `completedAt` | `ownerUid` must equal signed-in UID |
| `planner_sessions` | generated session ID | `ownerUid`, `title`, `subject`, `topic`, `date`, `startTime`, `endTime`, `done`, `remind`, timestamps | `ownerUid` must equal signed-in UID |

AI study-plan suggestions are validated by the backend, reviewed in the app,
then saved as ordinary `planner_sessions`. They are not persisted as a separate
AI plan document. Notifications are scheduled locally on the device; they are
not stored as Firestore `reminders` documents.

## File storage

Study files are uploaded to Cloudinary under `notes/<ownerUid>/<noteId>`.
Firestore stores the stable metadata and download URL. The configured upload
preset must restrict allowed formats and size; client checks alone are not a
security boundary.

## Local records

SQLite caches note and planner records, pending upload/session changes, and
deletion intents. The database is scoped by UID; sign-out must not expose one
user's cached records to another account. UI preferences (summary style and
daily reminder preference) are stored in AsyncStorage using a UID-specific
key. Local notification IDs are device-local and may need reconciliation after
reinstall or permission changes.

## Main relationships and queries

```text
Firebase user
 ├── notes ── summaries
 │         └── quizzes ── quizAttempts
 └── planner_sessions
```

```mermaid
erDiagram
    USER ||--o{ NOTE : owns
    USER ||--o{ SUMMARY : owns
    USER ||--o{ QUIZ : owns
    USER ||--o{ QUIZ_ATTEMPT : records
    USER ||--o{ PLANNER_SESSION : plans
    NOTE ||--o{ SUMMARY : summarizes
    NOTE ||--o{ QUIZ : supplies
    QUIZ ||--o{ QUIZ_ATTEMPT : attempted
```

- Notes are listed by owner and creation time, with pagination.
- Summaries and quizzes are associated with source notes when available.
- Quiz attempts are listed by owner and completion time for progress reporting.
- Planner sessions are listed by owner and scheduled date.

## Security and lifecycle

- Firestore client rules require authentication and prevent changing ownership.
- Cloudinary paths are namespaced by Firebase UID; production preset settings
  must be reviewed before release.
- The Express backend verifies Firebase ID tokens and never returns provider
  credentials.
- Account deletion and remote file/record cleanup still need a documented,
  tested product flow before release.
