# StudyGenius AI — final report draft outline

> **Draft only.** This is not submission-ready. Replace each `[TO COMPLETE]`
> with verified evidence, actual screenshots, and the team's confirmed
> contribution details. Do not claim cloud, cross-platform, or release success
> until it has been demonstrated.

## Title page

StudyGenius AI — Personal Learning Assistant  
CSE 464 — Mobile App Development, Fall 2026  
East Delta University, Department of Computer Science and Engineering  
Team: Ananda Dev Nath (222002112), Rafshia Mahbuba Ayshe (241012512)  
Instructor: Md. Jahidul Hasan Jahid  
Submission date: `[TO COMPLETE]`

## Abstract

StudyGenius AI is a cross-platform study assistant built with React Native and
Expo. It helps students organize study materials, generate AI summaries and
quizzes, plan revision sessions, receive local reminders, and review progress.
The app uses Firebase Authentication and Firestore for user-scoped records,
Cloudinary for study-file uploads, SQLite with an AsyncStorage fallback for
selected offline data, and a Node/Express backend that verifies Firebase ID
tokens before calling Gemini. The final report must describe only the features
verified in the submitted release build. `[ADD FINAL BUILD AND TEST SUMMARY]`

## 1. Introduction and problem statement

Students often keep lecture notes, exam dates, and revision materials in
separate tools. Preparing revision notes and practice questions manually takes
time, and study progress can be difficult to review. StudyGenius AI provides a
single mobile workflow for organizing materials, creating study aids, and
planning revision sessions. AI output is labeled as study assistance and must
be checked against course materials.

## 2. Users, objectives, and scope

The first version targets individual university and college students. Its
objectives are secure account access, supported file uploads, summaries and
quizzes, editable study plans, progress history, local reminders, and selected
offline access. Instructor/institution administration and remote push
notifications are outside the required scope.

## 3. System architecture and technology stack

Describe Expo Router screens, Zustand stores, Firebase Authentication and
Firestore, Cloudinary uploads, SQLite/AsyncStorage offline recovery, Expo
notifications/audio, and the authenticated Express-to-Gemini boundary. Insert
the verified architecture diagram and the actual package versions used in the
release. `[ADD DEPLOYMENT HOST, FIREBASE REGION, AND RELEASE VERSIONS]`

## 4. Data model

Describe `users`, `notes`, `summaries`, `quizzes`, `quizAttempts`, and
`planner_sessions`, including `ownerUid` and the rule that users can access
only their own records. Explain that AI study-plan suggestions are reviewed
and then stored as planner sessions. Insert the data model diagram from
`architecture/data-model.md`.

## 5. UI/UX design

Describe the eight proposal screens, navigation, accessibility, responsive
layouts, color and typography system, light/dark theme, loading/empty/error
states, and the final Figma prototype. Insert actual Figma frames or screenshots
and cite the share link. `[ADD Figma link, permission check, and screenshots]`

## 6. Implemented features

Document account flows, library search/filter/sort, upload validation and
progress, rename/delete, summary and quiz generation, quiz history, AI plan
generation/editing, planner completion, progress charts, profile preferences,
and local reminders. Include one short user journey and screenshots of the
release app. `[REMOVE ANY FEATURE NOT VERIFIED IN THE RELEASE BUILD]`

## 7. Device features and offline support

Describe camera/image selection and upload, device microphone recording for
speech-to-text, local notifications, and the per-user SQLite/AsyncStorage cache.
Explain what works offline, what requires the network, how pending operations
retry, and the behavior on sign-out. Add results from Android and iOS testing.

## 8. AI feature and secure backend

Describe authenticated endpoints for summaries, quizzes, speech
transcription, and study-plan suggestions; input/output schemas; rate limits;
timeouts/retries; server-only Gemini credentials; and the audio/content privacy
notice shown to users. Add the model name and measured behavior only after
checking the configured backend. `[ADD verified model and live-call evidence]`

## 9. Testing methodology and actual results

List test environment, devices/OS versions, test commands, core manual test
cases, and actual pass/fail outcomes. Include network-offline, permissions,
account switching, upload/rename persistence, AI errors, reminder delivery,
and quiz-attempt sync. `[INSERT the completed testing report; do not reuse
planned results]`

## 10. Technical challenges and solutions

1. **Firestore database unavailable:** the client can authenticate while cloud
   record writes fail if the project's default Firestore database is absent.
   Document the final provisioning and verification evidence.
2. **Expo Go native-module mismatch:** the speech-recognition package was not
   included in Expo Go. The voice input now records with `expo-audio` and sends
   the clip through the authenticated backend for transcription.
3. **Offline and in-flight edits:** stale cloud reads could overwrite a rename
   or resurrect a deletion. The stores now preserve local edits/deletion
   intents and retry pending changes. Add test/device evidence for the final
   implementation.

## 11. Security, privacy, and limitations

Describe UID-scoped Firestore rules, server-side token verification, secret
handling, file-type/size validation, AI data transfer, local cache ownership,
and account/file deletion. Clearly list any unconfigured cloud services,
unsupported file parsing, network dependencies, and unverified platforms.

## 12. Team contributions

`[TO COMPLETE FROM GIT AND FIGMA HISTORY]` Record each member's actual coding,
design, testing, integration, and documentation contributions. Confirm the
two-person team approval required by the course before final submission.

## 13. Conclusion and future work

Summarize the features that were actually demonstrated, the measured test
results, and remaining limitations. Optional work may include remote push,
Google Sign-In, flashcards, and CI improvements.

## References

Use the official Expo, React Native, Firebase, Google Gemini, Zustand, Jest,
and React Native Testing Library documentation used by the final
implementation. Record access dates and any code/library licenses.

## Required appendices

- Three or more real release-app screenshots.
- Actual test report and device matrix.
- Figma prototype link and data model diagram.
- APK build/version details and installation evidence.
- Live demo checklist and limitations.
