# Contributing to StudyGenius AI

This document defines the coding standards, workflow, and quality gates for the team. Both members must follow these conventions.

## 1. Branching Strategy

| Branch | Purpose | Protection |
|--------|---------|------------|
| `main` | Production-ready code only | Protected; merge via PR from `dev` only |
| `dev` | Integration branch for completed features | Protected; merge via PR from `feature/*` only |
| `feature/<short-name>` | One branch per screen, feature, or task | Created from `dev` |
| `fix/<short-name>` | Bug-fix branches only | Created from `dev` |

**Rules:**
- Never commit directly to `main` or `dev`.
- Use **Conventional Commits** (see below).
- Each member commits from their own GitHub account.
- All merges into `dev` require a **reviewed PR** from the other member.
- Delete feature/fix branches after merge.

## 2. Conventional Commits

Format: `<type>(<scope>): <subject>`

| Type | Use for |
|------|---------|
| `feat` | New feature |
| `fix` | Bug fix |
| `docs` | Documentation only |
| `style` | Formatting, missing semicolons, etc. |
| `refactor` | Code restructure without behavior change |
| `test` | Adding/updating tests |
| `chore` | Build, deps, config, tooling |

**Examples:**
```
feat(auth): add password-reset flow
fix(notes): handle upload failure gracefully
docs(api): update endpoint contracts
test(quiz): add scoring unit tests
```

## 3. Code Standards

### General
- **Language**: JavaScript (ES modules for mobile, CommonJS for backend). No TypeScript unless migrated.
- **No `any`** — not applicable in JS, but avoid unclear types in JSDoc.
- **Functional components & hooks only** — no class components.
- **Components ≤ 300 lines** — extract reusable UI to `src/components/`.
- **Loading, error, empty states** — required for every screen and API call.
- **No hardcoded secrets, URLs, API keys** — use environment variables.
- **No leftover `console.log`, commented-out code, or unused imports**.
- **ESLint + Prettier** — run `npm run lint` and `npm run format:check` before PR.

### Mobile (Expo + React Native)
- **Platform support**: iOS, Android, Web. Avoid platform-specific APIs without fallback (`Platform.OS` checks).
- **Theme**: Use `useTheme()` tokens (`src/theme/`). No ad-hoc colors/spacing.
- **Touch targets**: ≥ 48 dp (Input 52–56 dp).
- **Safe areas**: Use `Screen` component.
- **Navigation**: Expo Router in `app/`. Screens in `app/`, features in `src/features/`.
- **State**: Zustand stores in `src/stores/`. Screens call stores, not services directly.
- **Validation**: Client-side in `src/utils/validation.js`; server-side is source of truth.

### Backend (Node.js/Express)
- **Architecture**: `src/app.js` factory, `src/server.js` listener.
- **Middleware order**: helmet → CORS → JSON (1 MB) → pino-http → rate limit → `/api` router → 404 → `errorHandler`.
- **Auth**: `requireAuth` middleware verifies Firebase ID tokens.
- **Validation**: Zod schemas in `src/validators/`.
- **Errors**: Central `errorHandler` returns `{ error: { status, message } }`. Never leak secrets/stacks in production.
- **Secrets**: Only in `apps/backend/.env` (git-ignored). Never in mobile bundle.

## 4. Testing

- **Command**: `npm test` (runs both workspaces).
- **Backend**: Jest + supertest (`apps/backend/tests/`). Mock Firebase Admin.
- **Mobile**: Jest + React Native Testing Library (`apps/mobile/__tests__/`). Mock Firebase modules and SQLite.
- **Coverage**: Unit tests for business logic, validators, utils. At least 3 UI component tests.
- **Single test file**: `npm test --workspace apps/mobile -- __tests__/stores/notesStore.test.js`

## 5. Pull Request Process

1. Create `feature/<name>` or `fix/<name>` from `dev`.
2. Implement, test, lint locally.
3. Open PR to `dev` with the PR template filled out.
4. Other member reviews: checks checklist, runs tests, verifies no secrets.
5. Address review comments.
6. Merge to `dev` (squash or merge commit).
7. `dev` → `main` via reviewed PR for releases.

## 6. Security & Safety

- **Never commit**: `.env`, service-account JSON, keystores, local databases, API keys, build artifacts.
- `.gitignore` excludes: `node_modules/`, `.expo/`, `dist/`, `*.log`, `.env*`, `*serviceAccount*.json`, `*.keystore`, `*.jks`, `*.p12`.
- Report security issues privately; do not open public issues for secrets exposure.

## 7. GitHub Projects Task Board

Use the repo's **Projects (classic)** or **Projects (beta)**:
- Columns: `Backlog` → `Ready` → `In Progress` → `In Review` → `Done`.
- Each card: title, owner (A/R), estimate, acceptance criteria, linked PR.
- Update status daily; review weekly for workload balance.

---

**Reference**: `CLAUDE.md`, `INSTRUCTIONS.md`, `README.md` (Implemented / Not Implemented).