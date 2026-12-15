import { useEffect, useRef, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ThemeProvider } from '../src/theme/ThemeProvider';
import { ToastProvider } from '../src/components/Toast';
import { useAuthStore } from '../src/stores/authStore';
import { useTheme } from '../src/theme/ThemeProvider';
import { useNotesStore } from '../src/stores/notesStore';
import { usePlannerStore } from '../src/stores/plannerStore';
import { useAiStore } from '../src/stores/aiStore';
import { useQuizStore } from '../src/stores/quizStore';
import { cancelAllReminders, initializeNotificationRuntime } from '../src/services/notifications/studyReminder';

/**
 * Loads the design-system fonts before the first paint so headings render in
 * Plus Jakarta Sans (proposal §12.6). The app always renders after at most a
 * short delay; if font loading fails the system font is used as a fallback.
 */
function useDesignFonts() {
  const [loaded] = useFonts({
    PlusJakartaSans: require('../assets/fonts/PlusJakartaSans.ttf'),
    Inter: require('../assets/fonts/Inter.ttf'),
  });
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    // Safety net: never block the app for more than 1.5s on font loading.
    const timer = setTimeout(() => setTimedOut(true), 1500);
    return () => clearTimeout(timer);
  }, []);

  return loaded || timedOut;
}

/**
 * Protected-route guard (proposal workstream: Navigation & core screens).
 * Sends unauthenticated users to login and authenticated users into the app.
 * The welcome screen (index) stays public; auth screens stay public.
 */
function useAuthRedirect() {
  const status = useAuthStore((s) => s.status);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (status === 'initializing') {
      return;
    }

    const inAuthGroup = segments[0] === '(auth)';
    const onLegal = segments[0] === 'legal';
    const onWelcome = segments.length === 0;
    const isSignedIn = status === 'signedIn';

    if (!isSignedIn && !inAuthGroup && !onWelcome && !onLegal) {
      router.replace('/(auth)/login');
    } else if (isSignedIn && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [status, segments, router]);
}

/**
 * Clears per-user data as soon as the user signs out, so the next account never
 * sees the previous account's notes, sessions, or AI results.
 */
function useClearStoresOnSignOut() {
  const status = useAuthStore((state) => state.status);
  const previousUid = useRef(null);

  useEffect(() => {
    const uid = useAuthStore.getState().user?.uid;

    if (status === 'signedIn') {
      previousUid.current = uid ?? null;
      return;
    }

    if (status === 'signedOut' && previousUid.current) {
      const signedOutUid = previousUid.current;
      previousUid.current = null;
      useNotesStore.getState().clear(signedOutUid);
      usePlannerStore.getState().reset();
      useAiStore.getState().reset();
      useQuizStore.getState().reset();
      cancelAllReminders(signedOutUid).catch(() => {});
    }
  }, [status]);
}

/** Light status-bar icons on a dark theme, dark icons on a light one. */
function ThemedStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />;
}

export default function RootLayout() {
  const fontsReady = useDesignFonts();
  const router = useRouter();
  useAuthRedirect();
  useClearStoresOnSignOut();

  useEffect(() => {
    useAuthStore.getState().bootstrap();
    return () => useAuthStore.getState().teardown();
  }, []);

  useEffect(() => {
    let active = true;
    let cleanup;
    initializeNotificationRuntime(() => {
      if (active) router.push('/(tabs)/planner');
    }).then((removeListener) => {
      cleanup = removeListener;
    }).catch(() => {});
    return () => {
      active = false;
      cleanup?.();
    };
  }, [router]);

  if (!fontsReady) {
    return <View style={{ flex: 1, backgroundColor: '#F7F8FC' }} />;
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ToastProvider>
          <ThemedStatusBar />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="summary/index" />
            <Stack.Screen name="quiz/index" />
            <Stack.Screen name="notifications" />
            <Stack.Screen name="legal/terms" />
            <Stack.Screen name="legal/privacy" />
          </Stack>
        </ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
