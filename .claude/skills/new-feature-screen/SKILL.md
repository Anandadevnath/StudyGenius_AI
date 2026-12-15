---
name: new-feature-screen
description: Scaffold a new mobile feature (screen, Zustand store, service, Jest test) following this repo's layering.
disable-model-invocation: true
---

Create feature `$ARGUMENTS` in `apps/mobile`, following CLAUDE.md layering: screen -> store -> service.

1. Service in `src/services/<area>/<name>.js`. Firebase or API calls only here. API calls go through `apiRequest`.
2. Zustand store in `src/stores/<name>Store.js`. Keep `error` and `actionPending` state, rethrow errors.
3. Components in `src/features/<name>/`. Use shared components and `useTheme()` tokens. Touch targets >= 48 dp. `useToast()` for feedback, `ConfirmDialog` for destructive actions.
4. Screen in `app/`. Screens never call Firebase directly. Plain JavaScript, relative imports.
5. Jest test in `__tests__/<name>Store.test.js`. Mock Firebase modules with `jest.mock`.
6. Run `npm run lint` and `npm test --workspace apps/mobile`.
7. Update "Implemented so far" in README.md.
