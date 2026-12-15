import { useState } from 'react';
import { ScrollView, Share, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { FadeInView } from '../../components/FadeInView';
import { KeyPointCard } from './KeyPointCard';
import { readingStats, summaryToText } from './summaryText';
import { useTheme } from '../../theme/ThemeProvider';

const STYLE_LABEL = { concise: 'Concise', comprehensive: 'Detailed' };

function SectionTitle({ icon, color, children, right }) {
  const { colors } = useTheme();
  return (
    <View style={styles.sectionHead}>
      <Ionicons name={icon} size={18} color={color} />
      <Text variant="title" color={colors.textHeading} style={styles.flex}>
        {children}
      </Text>
      {right}
    </View>
  );
}

/** The generated summary with its actions. `style` is null for a saved summary. */
export function SummaryResult({ summary, style, saved, saving, onSave, onNew, onQuiz, onOtherStyle }) {
  const { colors } = useTheme();
  const [collapsed, setCollapsed] = useState(() => new Set());
  const { words, minutes } = readingStats(summary);
  const allCollapsed = collapsed.size === summary.keyPoints.length;
  const otherStyle = style === 'comprehensive' ? 'concise' : 'comprehensive';

  const toggle = (index) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  const toggleAll = () =>
    setCollapsed(allCollapsed ? new Set() : new Set(summary.keyPoints.map((_, i) => i)));
  const share = () => Share.share({ title: summary.title, message: summaryToText(summary) }).catch(() => {});

  return (
    <>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <FadeInView style={styles.headerBlock}>
          <Text variant="headlineSm" color={colors.textHeading}>
            {summary.title}
          </Text>
          <View style={styles.meta}>
            <View style={styles.metaItem}>
              <Ionicons name="time-outline" size={14} color={colors.textMuted} />
              <Text variant="labelSm" color={colors.textMuted}>
                {minutes} min read · {words} words
              </Text>
            </View>
            {style ? (
              <View style={styles.metaItem}>
                <Ionicons name={style === 'concise' ? 'flash-outline' : 'library-outline'} size={14} color={colors.textMuted} />
                <Text variant="labelSm" color={colors.textMuted}>
                  {STYLE_LABEL[style]}
                </Text>
              </View>
            ) : null}
            <View style={styles.metaItem}>
              <Ionicons name="sparkles" size={14} color={colors.aiAccent} />
              <Text variant="labelSm" color={colors.aiAccent}>
                AI-generated
              </Text>
            </View>
          </View>
        </FadeInView>

        <FadeInView delay={80}>
          <Card style={styles.card}>
            <SectionTitle icon="document-text-outline" color={colors.primary}>
              Executive summary
            </SectionTitle>
            <Text variant="body" color={colors.textBody} style={styles.exec}>
              {summary.executiveSummary}
            </Text>
          </Card>
        </FadeInView>

        <FadeInView delay={140}>
          <SectionTitle
            icon="list-outline"
            color={colors.primary}
            right={
              <Text variant="labelSm" color={colors.primary} onPress={toggleAll} accessibilityRole="button">
                {allCollapsed ? 'Expand all' : 'Collapse all'}
              </Text>
            }
          >
            Key concepts ({summary.keyPoints.length})
          </SectionTitle>
        </FadeInView>

        {summary.keyPoints.map((point, index) => (
          <FadeInView key={point.n ?? index} delay={180 + Math.min(index, 6) * 50}>
            <KeyPointCard point={point} index={index} collapsed={collapsed.has(index)} onToggle={() => toggle(index)} />
          </FadeInView>
        ))}

        {summary.definition ? (
          <FadeInView delay={240}>
            <Card style={[styles.card, { backgroundColor: colors.aiHighlightSoft }]}>
              <SectionTitle icon="bulb-outline" color={colors.aiHighlight}>
                Key definition
              </SectionTitle>
              <Text variant="title" color={colors.textHeading}>
                {summary.definition.term}
              </Text>
              <Text variant="body" color={colors.textBody}>
                {summary.definition.body}
              </Text>
            </Card>
          </FadeInView>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
        <Button label="Quiz me on this" icon="help-circle-outline" onPress={onQuiz} />
        <View style={styles.row}>
          <Button
            label={saved ? 'Saved' : 'Save'}
            variant="secondary"
            icon={saved ? 'checkmark-circle-outline' : 'bookmark-outline'}
            loading={saving}
            disabled={saving || saved}
            fullWidth={false}
            style={styles.flex}
            onPress={onSave}
          />
          <Button label="Share" variant="secondary" icon="share-outline" fullWidth={false} style={styles.flex} onPress={share} />
          <Button label="New" variant="outline" icon="add" fullWidth={false} style={styles.flex} onPress={onNew} />
        </View>
        {style ? (
          <Text variant="labelSm" color={colors.primary} style={styles.other} onPress={() => onOtherStyle(otherStyle)} accessibilityRole="button">
            Try the {STYLE_LABEL[otherStyle].toLowerCase()} style instead
          </Text>
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 16, gap: 14 },
  headerBlock: { gap: 8, paddingHorizontal: 4 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  card: { gap: 8 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  exec: { lineHeight: 22 },
  footer: { padding: 16, gap: 10, borderTopWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', gap: 10 },
  other: { textAlign: 'center', paddingVertical: 4 },
});

export default SummaryResult;
