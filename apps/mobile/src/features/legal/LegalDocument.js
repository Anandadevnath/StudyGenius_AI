import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Card } from '../../components/Card';
import { Screen } from '../../components/Screen';
import { IconButton } from '../../components/IconButton';
import { FadeInView } from '../../components/FadeInView';
import { useTheme } from '../../theme/ThemeProvider';
import { LAST_UPDATED, LEGAL_DOCS } from './legalContent';

/** Reads like a page, not a wall of text: one card per section. */
export function LegalDocument({ doc }) {
  const { colors } = useTheme();
  const router = useRouter();
  const content = LEGAL_DOCS[doc];

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <IconButton name="arrow-back" onPress={() => router.back()} label="Go back" />
        <Text variant="headlineSm" color={colors.textHeading} style={styles.flex}>
          {content.title}
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <FadeInView style={styles.intro}>
          <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name={content.icon} size={22} color={colors.primary} />
          </View>
          <Text variant="body" color={colors.textBody}>
            {content.intro}
          </Text>
          <Text variant="labelSm" color={colors.textMuted}>
            Last updated {LAST_UPDATED}
          </Text>
        </FadeInView>
        {content.sections.map((section, index) => (
          <FadeInView key={section.heading} delay={60 + index * 40}>
            <Card style={styles.card}>
              <Text variant="title" color={colors.textHeading}>
                {section.heading}
              </Text>
              <Text variant="bodySm" color={colors.textBody} style={styles.body}>
                {section.body}
              </Text>
            </Card>
          </FadeInView>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  content: { paddingHorizontal: 16, paddingBottom: 24, gap: 12 },
  intro: { gap: 10, paddingBottom: 4 },
  icon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  card: { gap: 6 },
  body: { lineHeight: 21 },
});

export default LegalDocument;
