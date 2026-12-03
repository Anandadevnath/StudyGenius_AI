# Mobile features

Feature modules contain reusable interface pieces used by the Expo Router
screens.

- `dashboard/` — quick actions, daily target, recent materials, and Copilot
  prompt card.
- `library/` — note cards, upload state, and list utilities.
- `summary/` — summary header and key-point cards.
- `quiz/` — quiz option row.
- `planner/` — week strip, session card, time field, and AI plan review modal.
- `progress/` — stats, weekly chart, mastery rows, and progress utilities.

Auth flows are routed under `app/(auth)/`; shared UI lives in `src/components/`.
The dashboard still uses sample data for some non-critical panels; library,
planner, quiz, and progress data are read from their stores/services.
