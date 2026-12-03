# Project completion tracker

This tracker maps the CSE 464 proposal to repository work and submission
evidence. Source code being present does not prove that a cloud service or
release build works. The mobile app previously logged that the Firebase
default Firestore database was missing; live data persistence must be
rechecked after Firebase is configured.

## Repository work

| Deliverable | Status | Remaining action / evidence |
| --- | --- | --- |
| App screens and navigation | Implemented in source | Run the user journeys on supported builds and capture evidence |
| Auth, account profile, password reset | Implemented in source | Verify Firebase Auth provider and persistence in the target project |
| Study library and upload/rename/delete | Implemented in source | Verify Cloudinary preset restrictions and Firestore metadata writes against the configured project |
| AI summary and quiz | Implemented in source | Verify live backend credentials and successful calls on a release-like build |
| AI speech transcription | Implemented in source | Try in Expo Go/device with microphone permission and working backend |
| AI study-plan suggestions | Implemented in source in this work | Review editable suggestions, save them, and verify they survive a restart |
| Quiz attempt history | Implemented in source in this work | Verify local recovery and Firestore sync; run the updated test suite |
| Planner and local reminders | Implemented in source | Verify permissions, scheduled delivery, tapping a notification, and Expo Go/dev-build behavior |
| SQLite/offline cache | Implemented with AsyncStorage fallback | Test offline create/edit/delete, sign-out/in, and sync recovery on a device |
| Firestore/Storage rules | Rule files exist | Publish Firestore rules; Firebase Storage rules are not the active Cloudinary upload boundary |
| Data model diagram | Added to `architecture/data-model.md` | Include it in the final report or export it as a diagram image |
| State-management plan | Added to `state-management-plan.md` | Include it with the midterm/final evidence |
| App icon | 1024×1024 icon file exists | Confirm the final mark at small sizes in a native release build |
| Feature graphic | 1024×500 graphic created | Review branding and include in final submission assets |
| README and setup docs | Updated | Confirm final service URLs, project settings, and contributor links |

## External or live evidence still needed

| Priority | Item | What must happen |
| --- | --- | --- |
| Blocker | Firebase cloud setup | Create the default Firestore database if absent, confirm Auth and Storage settings, publish rules, and verify with a test account |
| Blocker | Secrets and backend hosting | Confirm private Firebase Admin and Gemini credentials, configure a reachable HTTPS backend, and update the app's public API base URL |
| High | Cloud upload policy | Confirm the Cloudinary unsigned preset is restricted to the required folder/file types and size; test upload, rename, and delete persistence |
| High | Figma | Finish the eight screen frames, navigation, styles, light/dark states, at least five UX annotations, and instructor-accessible sharing. The proposal describes mockups, not a verified final Figma file |
| High | Automated test evidence | Run the updated mobile suite and backend suite; record actual pass/fail results and limitations in the testing report |
| High | Android and iOS | Test Android on emulator/physical device and iOS on Simulator or device; check responsive layouts and core flows |
| High | Screenshots | Capture at least three real app screenshots: dashboard, AI summary/quiz, planner/progress |
| High | Signed APK | Configure release credentials outside the repository, build, install on a physical device, and record build details |
| High | Real-device demonstration | Rehearse auth, upload, AI feature, saved results, two device features, and a failure/loading state |
| Required | Course administration | Confirm the two-member team approval, submit the stack declaration if not already done, and share the repository with the instructor |
| Required | Collaboration evidence | Confirm GitHub branches, reviewed pull requests, repository link, team profiles, and attribution/credits |
| Required | Final report | Produce the 10–15 page report from actual implementation, screenshots, test results, technical challenges, contributions, limitations, and references |

## Optional stretch goals

CI workflow, Google Sign-In, remote push notifications, flashcards, study
streak badges, additional animations, and separate production/development
Firebase projects are optional unless the team decides to claim them.
