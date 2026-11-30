# Navigation Integration Docs

> **Status**: Documented for current implementation. Update when routes change.

## Overview

StudyGenius AI uses **Expo Router** (file-based routing on top of React Navigation) in `apps/mobile/app/`. The navigation structure follows the proposal's 8-screen design with a 5-tab bottom bar and two stack screens.

## Route Map

| Path | Screen | Type | Auth |
|------|--------|------|------|
| `/` | Welcome/Onboarding | Stack (root) | Public |
| `/(auth)/login` | Sign In / Register (tabs) | Stack | Public |
| `/(auth)/forgot-password` | Password Reset | Stack | Public |
| `/(tabs)/` | Home Dashboard | Tab (index) | Private |
| `/(tabs)/library` | Notes Library & Upload | Tab | Private |
| `/(tabs)/planner` | Study Planner | Tab | Private |
| `/(tabs)/progress` | Progress & Profile | Tab | Private |
| `/summary` | AI Summary | Stack | Private |
| `/quiz` | AI Quiz | Stack | Private |

## Layout Hierarchy

```
app/_layout.js
  ├─ Providers: SafeAreaProvider → ThemeProvider → ToastProvider
  ├─ Auth bootstrap: useAuthStore.bootstrap()
  ├─ Auth redirect guard: blocks all except `/` and `/(auth)/*` unless signedIn
  └─ Root stack
      ├─ index.js (Welcome)
      ├─ (auth)/_layout.js (Stack, no tabs)
      │   ├─ login.js
      │   └─ forgot-password.js
      ├─ (tabs)/_layout.js (Tabs + bottom bar)
      │   ├─ index.js (Home)
      │   ├─ library.js
      │   ├─ planner.js
      │   └─ progress.js
      ├─ summary/index.js (Stack screen)
      └─ quiz/index.js (Stack screen)
```

## Auth Guard (`app/_layout.js`)

```javascript
// Runs on every navigation
const { status } = useAuthStore();
const isPublic = route.name === 'index' || route.name?.startsWith('(auth)');

if (!isPublic && status !== 'signedIn') {
  router.replace('/(auth)/login');
}
```

- **Public routes**: `/` (Welcome), `/(auth)/login`, `/(auth)/forgot-password`.
- **Private routes**: All `(tabs)/*`, `/summary`, `/quiz`.
- **Bootstrap**: `useAuthStore.bootstrap()` subscribes to `onAuthStateChanged` and sets initial `status`.

## Navigation Actions

| From | To | Method |
|------|-----|--------|
| Welcome → Login | `/(auth)/login` | `router.push('/(auth)/login')` |
| Login/Register → Dashboard | `/(tabs)/` | `router.replace('/(tabs)')` |
| Dashboard Quick Actions | `/summary`, `/quiz`, `/(tabs)/library`, `/(tabs)/planner` | `router.push(...)` |
| Library note tap | `/summary` (with note params) | `router.push('/summary', { params: { noteId, title } })` |
| Summary → Quiz | `/quiz` | `router.push('/quiz')` |
| Any → Sign Out | `/(auth)/login` | `router.replace('/(auth)/login')` after `logout()` |

## Deep Linking

Expo Router handles deep links automatically. The scheme is defined in `app.json`:

```json
"scheme": "studygenius"
```

Example: `studygenius://summary?noteId=abc123` opens the Summary screen.

## Protected Route Pattern

Screens that require auth **do not** need individual checks — the root layout guard handles it. If you add a new private screen:

1. Place it under `(tabs)/` for tab screens, or at root level for stack screens.
2. No extra guard needed.

To make a new screen public, add its route to the `isPublic` check in `app/_layout.js`.

## Tab Bar Configuration (`app/(tabs)/_layout.js`)

```javascript
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ... }} />
      <Tabs.Screen name="library" options={{ title: 'Library', tabBarIcon: ... }} />
      <Tabs.Screen name="planner" options={{ title: 'Planner', tabBarIcon: ... }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress', tabBarIcon: ... }} />
    </Tabs>
  );
}
```

Icons: `home`, `library`, `calendar`, `bar-chart` (Ionicons).

## Adding a New Screen

1. **Tab screen**: Create `app/(tabs)/new-screen.js`, add `<Tabs.Screen name="new-screen" ... />` to `(tabs)/_layout.js`.
2. **Stack screen**: Create `app/new-screen.js` (or in a group), it's auto-mounted.
3. **Auth**: Private by default; add to `isPublic` in `_layout.js` only if truly public.

## Navigation Params

Use `router.push('/path', { params: { key: value } })` and read in screen via `useLocalSearchParams()` (Expo Router v3+).

Example (Summary screen receiving a note):
```javascript
const { noteId, title } = useLocalSearchParams();
```

## Testing Navigation

- Web preview: `npm run dev:mobile` → press `w`.
- Verify: auth redirect (unsigned → login), tab switching, stack push/pop, deep link scheme.
- Unit tests: mock `useRouter` and `useLocalSearchParams` from `expo-router`.

## Related Files

| File | Purpose |
|------|---------|
| `app/_layout.js` | Root layout, providers, auth guard |
| `app/(auth)/_layout.js` | Auth stack layout |
| `app/(tabs)/_layout.js` | Tab bar + 5 tabs |
| `src/stores/authStore.js` | `bootstrap()`, `status`, `user` |
| `app/index.js` | Welcome screen |
| `app/(auth)/login.js` | Sign In / Register tabs |
| `app/summary/index.js` | AI Summary stack screen |
| `app/quiz/index.js` | AI Quiz stack screen |