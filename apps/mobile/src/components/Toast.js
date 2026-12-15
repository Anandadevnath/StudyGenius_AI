import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './Text';
import { useTheme } from '../theme/ThemeProvider';

const ToastContext = createContext(null);

// Short by default: success and info are glanced at, errors are read.
const TONES = {
  success: { icon: 'checkmark-circle', duration: 2200 },
  info: { icon: 'information-circle', duration: 2800 },
  error: { icon: 'alert-circle', duration: 4500 },
};
const MAX_DURATION = 6000;
const MAX_QUEUED = 3;
const HIDDEN_Y = -140;

const toastKey = (t) => `${t.tone}|${t.title}|${t.message ?? ''}`;

function ToastItem({ toast, onDone }) {
  const theme = useTheme();
  const { colors } = theme;
  const translateY = useRef(new Animated.Value(HIDDEN_Y)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const timerRef = useRef(null);
  const closingRef = useRef(false);
  const durationRef = useRef(toast.duration);
  durationRef.current = toast.duration;

  const dismiss = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    clearTimeout(timerRef.current);
    Animated.parallel([
      Animated.timing(translateY, { toValue: HIDDEN_Y, duration: 200, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
    ]).start(() => onDone());
  }, [translateY, opacity, onDone]);

  const startTimer = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(dismiss, durationRef.current);
  }, [dismiss]);

  // Slide in once.
  useEffect(() => {
    Animated.parallel([
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 5, speed: 14 }),
      Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }),
    ]).start();
    return () => clearTimeout(timerRef.current);
  }, [translateY, opacity]);

  // Restart the countdown when the same toast fires again (`bump`).
  useEffect(() => {
    startTimer();
  }, [toast.bump, startTimer]);

  // Swipe up to dismiss; the countdown pauses while a finger is down.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderGrant: () => clearTimeout(timerRef.current),
        onPanResponderMove: (_e, g) => translateY.setValue(Math.min(0, g.dy)),
        onPanResponderRelease: (_e, g) => {
          if (g.dy < -28 || g.vy < -0.6) dismiss();
          else {
            Animated.spring(translateY, { toValue: 0, useNativeDriver: true }).start();
            startTimer();
          }
        },
        onPanResponderTerminate: () => {
          Animated.spring(translateY, { toValue: 0, useNativeDriver: true }).start();
          startTimer();
        },
      }),
    [translateY, dismiss, startTimer],
  );

  const tone = TONES[toast.tone] ? toast.tone : 'info';
  const accent = { success: colors.success, error: colors.danger, info: colors.primary }[tone];
  const accentSoft = { success: colors.successSoft, error: colors.dangerSoft, info: colors.primarySoft }[tone];

  return (
    <Animated.View
      {...pan.panHandlers}
      accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'}
      style={[
        styles.toast,
        { backgroundColor: colors.surface, borderColor: colors.border, transform: [{ translateY }], opacity },
        theme.shadows.card,
      ]}
    >
      <Pressable
        onPress={dismiss}
        style={styles.content}
        accessibilityRole="alert"
        accessibilityLabel={`${toast.title}${toast.message ? `. ${toast.message}` : ''}`}
        accessibilityHint="Tap to dismiss"
      >
        <View style={[styles.iconWrap, { backgroundColor: accentSoft }]}>
          <Ionicons name={TONES[tone].icon} size={20} color={accent} />
        </View>
        <View style={styles.body}>
          <Text variant="title" color={colors.textHeading} numberOfLines={1}>
            {toast.title}
          </Text>
          {toast.message ? (
            <Text variant="bodySm" color={colors.textBody} numberOfLines={2}>
              {toast.message}
            </Text>
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}

/**
 * One toast at a time. The same message firing again only restarts its timer,
 * an error jumps ahead of a lower-priority toast, and the rest wait their turn.
 */
export function ToastProvider({ children }) {
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState(null);
  const currentRef = useRef(null);
  const queueRef = useRef([]);
  const nextId = useRef(0);

  const show = useCallback((toast) => {
    currentRef.current = toast;
    setCurrent(toast);
  }, []);

  const showToast = useCallback(
    (options) => {
      const tone = TONES[options.tone] ? options.tone : 'info';
      const toast = {
        tone,
        title: options.title,
        message: options.message,
        duration: Math.min(options.duration ?? TONES[tone].duration, MAX_DURATION),
        bump: 0,
      };
      if (!toast.title) return;
      const key = toastKey(toast);
      const active = currentRef.current;

      if (active && toastKey(active) === key) {
        show({ ...active, bump: active.bump + 1 });
      } else if (queueRef.current.some((queued) => toastKey(queued) === key)) {
        // Already waiting.
      } else if (!active) {
        show({ ...toast, id: ++nextId.current });
      } else if (tone === 'error' && active.tone !== 'error') {
        show({ ...toast, id: ++nextId.current });
      } else {
        queueRef.current.push({ ...toast, id: ++nextId.current });
        if (queueRef.current.length > MAX_QUEUED) queueRef.current.shift();
      }
    },
    [show],
  );

  const handleDone = useCallback(
    (id) => {
      if (currentRef.current?.id !== id) return;
      const next = queueRef.current.shift() ?? null;
      currentRef.current = next;
      setCurrent(next);
    },
    [],
  );

  const dismissToast = useCallback(() => {
    queueRef.current = [];
    currentRef.current = null;
    setCurrent(null);
  }, []);

  const value = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {current ? (
        <View pointerEvents="box-none" style={[styles.layer, { top: insets.top + 8 }]}>
          <ToastItem key={current.id} toast={current} onDone={() => handleDone(current.id)} />
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  // Outside the provider (e.g. in a test) toasts are silently skipped.
  return ctx ?? { showToast: () => {}, dismissToast: () => {} };
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 16, right: 16, zIndex: 1000, alignItems: 'center' },
  toast: {
    width: '100%',
    maxWidth: 480,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, minHeight: 56 },
  iconWrap: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 1 },
});

export default ToastProvider;
