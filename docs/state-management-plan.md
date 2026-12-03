# State management plan

StudyGenius AI uses Zustand for shared feature state and local React state for
short-lived screen details such as modal visibility, text fields, and selection
within an open quiz. Services own Firebase, SQLite, AsyncStorage, notification,
and backend calls so screens do not duplicate data-access behavior.

## Stores and responsibilities

| Store | Owns | Persistence and boundaries |
| --- | --- | --- |
| `authStore` | Current Firebase user, auth bootstrap, login/register/logout, profile-name updates, ID-token access | Firebase Authentication is authoritative; never persist passwords or tokens in Zustand |
| `notesStore` | Library rows, upload progress, pagination, rename/delete state, pending sync | Cloudinary + Firestore when online; SQLite cache and pending intents for offline recovery; all operations scoped to UID |
| `aiStore` | Current generated summary, generation status/error, saved summaries | Summary generation through authenticated API; saved summaries in Firestore; clear on account switch/sign-out |
| `quizStore` | Current quiz, answer selection, score, generation status/error, completion save status | Quiz generation through authenticated API; completed attempts are saved to Firestore with a local pending-sync copy; clear transient quiz state when leaving/resetting |
| `plannerStore` | Planner sessions, selected date, load/error state, completion/reminder toggles | Firestore plus SQLite cache and deletion intents; notification schedules reconciled locally |
| `profileSettingsStore` | Summary style and daily reminder preference | AsyncStorage key includes UID; notification permission/scheduling must succeed before preference is committed |
| `ThemeProvider` | Active palette and display theme | Theme is derived from app/device configuration; visual settings should be UID-safe if persisted later |

## State flow

1. The root layout bootstraps Firebase Auth and exposes the signed-in user.
2. Screens request store actions; stores call service modules and expose
   `idle/loading/success/error` or equivalent state for the UI.
3. Cloud-backed stores read the user-scoped local cache first, then refresh from
   Firestore. Pending writes and deletions remain visible until the cloud
   confirms them.
4. On account change, user-owned state is reset or reloaded for the new UID.
   A stale request must not overwrite the new user's state.
5. Screen-only state stays local and is discarded when its screen/modal closes.

## Rules

- Keep service calls out of presentational components where a store or feature
  service already owns the flow.
- Do not treat a successful local cache write as proof that Firestore synced;
  surface pending state and retry on the next load/connection.
- Keep deletion intents until a successful remote read confirms absence.
- Reset transient AI output and account-scoped collections when signing out or
  switching accounts.
- Add loading, empty, offline, and retry states when adding a new async store
  action.

## Remaining review

The store tests cover core actions and several offline/race conditions. Before
submission, review state reset behavior across all screens on sign-out and add
component-level tests for the planner AI suggestion review flow and account
switching.
