import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../src/components/Text';
import { Button } from '../src/components/Button';
import { Screen } from '../src/components/Screen';
import { Card } from '../src/components/Card';
import { FadeInView } from '../src/components/FadeInView';
import { useTheme } from '../src/theme/ThemeProvider';

// Each line describes something the app really does.
const FEATURES = [
  {
    icon: 'document-text',
    tone: 'primary',
    title: 'AI summaries',
    sub: 'Turn your notes into short, clear summaries with key points.',
  },
  {
    icon: 'help-circle',
    tone: 'ai',
    title: 'Practice quizzes',
    sub: 'Generate questions from your notes and track your scores.',
  },
  {
    icon: 'calendar',
    tone: 'highlight',
    title: 'Study planner',
    sub: 'Plan sessions, get reminders, or let AI build a plan for your exam.',
  },
];

const TONE_BG = { primary: 'primarySoft', ai: 'aiAccentSoft', highlight: 'aiHighlightSoft' };
const TONE_FG = { primary: 'primary', ai: 'aiAccent', highlight: 'aiHighlight' };

/** Hero artwork that gently floats up and down. */
function HeroArt({ colors }) {
  const float = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, {
          toValue: 1,
          duration: 2200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(float, {
          toValue: 0,
          duration: 2200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [float]);

  const translateY = float.interpolate({ inputRange: [0, 1], outputRange: [6, -6] });

  return (
    <Animated.View style={[styles.art, { transform: [{ translateY }] }]}>
      <View style={[styles.artCircle, { backgroundColor: colors.surface }]}>
        <Ionicons name="book" size={56} color={colors.primary} />
      </View>
      <Ionicons name="sparkles" size={26} color={colors.aiAccent} style={styles.sparkleTop} />
      <Ionicons name="sparkles" size={18} color={colors.aiHighlight} style={styles.sparkleSide} />
      <Ionicons name="sparkles" size={14} color={colors.primary} style={styles.sparkleLow} />
    </Animated.View>
  );
}

export default function WelcomeScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const goToLogin = () => router.push('/(auth)/login');

  return (
    <Screen edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <FadeInView>
          <View style={styles.brandRow}>
            <View style={[styles.logo, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="school" size={20} color={colors.primary} />
            </View>
            <View style={styles.flex}>
              <Text variant="headlineSm" color={colors.textHeading}>
                StudyGenius{' '}
                <Text variant="headlineSm" color={colors.primary}>
                  AI
                </Text>
              </Text>
              <Text variant="labelXs" color={colors.textMuted} style={styles.letterSpacing}>
                SMART STUDY COMPANION
              </Text>
            </View>
          </View>
        </FadeInView>

        <FadeInView delay={80}>
          <View style={[styles.hero, { backgroundColor: colors.primarySoft }]}>
            <HeroArt colors={colors} />
          </View>
        </FadeInView>

        <FadeInView delay={160} style={styles.headlineBlock}>
          <Text variant="display" color={colors.textHeading} style={styles.centered}>
            Study smarter, not harder
          </Text>
          <Text variant="body" color={colors.textBody} style={styles.centered}>
            Turn your lecture notes into summaries, quizzes and study plans, all in one place.
          </Text>
        </FadeInView>

        {FEATURES.map((feature, index) => (
          <FadeInView key={feature.title} delay={240 + index * 80}>
            <Card style={styles.feature}>
              <View style={styles.featureRow}>
                <View style={[styles.featureIcon, { backgroundColor: colors[TONE_BG[feature.tone]] }]}>
                  <Ionicons name={feature.icon} size={22} color={colors[TONE_FG[feature.tone]]} />
                </View>
                <View style={styles.flex}>
                  <Text variant="title" color={colors.textHeading}>
                    {feature.title}
                  </Text>
                  <Text variant="bodySm" color={colors.textMuted}>
                    {feature.sub}
                  </Text>
                </View>
              </View>
            </Card>
          </FadeInView>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <Button label="Get started free" iconRight="arrow-forward" onPress={goToLogin} />
        <Pressable
          onPress={goToLogin}
          accessibilityRole="button"
          accessibilityLabel="Sign in to an existing account"
          style={styles.signInRow}
        >
          <Text variant="body" color={colors.textBody}>
            I already have an account ·{' '}
          </Text>
          <Text variant="title" color={colors.primary}>
            Sign in
          </Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 16, gap: 16 },
  flex: { flex: 1 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8 },
  logo: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  letterSpacing: { letterSpacing: 1, marginTop: 1 },
  hero: { height: 200, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  art: { width: 150, height: 130, alignItems: 'center', justifyContent: 'center' },
  artCircle: { width: 104, height: 104, borderRadius: 52, alignItems: 'center', justifyContent: 'center' },
  sparkleTop: { position: 'absolute', top: 0, right: 14 },
  sparkleSide: { position: 'absolute', top: 40, left: 6 },
  sparkleLow: { position: 'absolute', bottom: 6, right: 4 },
  headlineBlock: { gap: 10 },
  centered: { textAlign: 'center' },
  feature: { padding: 14 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  featureIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  footer: { padding: 16, gap: 6 },
  signInRow: { minHeight: 48, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
});
