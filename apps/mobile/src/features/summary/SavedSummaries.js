import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Card } from '../../components/Card';
import { FadeInView } from '../../components/FadeInView';
import { useTheme } from '../../theme/ThemeProvider';
import { toDate } from '../../utils/datetime';

function savedDate(item) {
  const date = toDate(item.createdAt);
  return date ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
}

/** Saved summaries: open one or delete it. Shows a retry when loading failed. */
export function SavedSummaries({ items, status, onOpen, onDelete, onRetry }) {
  const { colors } = useTheme();
  if (items.length === 0 && status !== 'error') return null;

  return (
    <FadeInView delay={140} style={styles.wrap}>
      <View style={styles.head}>
        <Ionicons name="bookmarks-outline" size={18} color={colors.primary} />
        <Text variant="title" color={colors.textHeading}>
          Saved summaries{items.length ? ` (${items.length})` : ''}
        </Text>
      </View>

      {status === 'error' ? (
        <Card style={styles.row}>
          <Ionicons name="cloud-offline-outline" size={20} color={colors.warning} />
          <Text variant="bodySm" color={colors.textBody} style={styles.flex}>
            Could not load your saved summaries.
          </Text>
          <Text variant="labelSm" color={colors.primary} onPress={onRetry} accessibilityRole="button">
            Retry
          </Text>
        </Card>
      ) : null}

      {items.map((item) => {
        const id = item.id ?? item.summaryId;
        const points = item.summaryData?.keyPoints?.length ?? 0;
        const date = savedDate(item);
        return (
          <Card key={id} style={styles.item} onPress={() => onOpen(item)}>
            <View style={styles.row}>
              <View style={[styles.icon, { backgroundColor: colors.aiAccentSoft }]}>
                <Ionicons name="reader-outline" size={18} color={colors.aiAccent} />
              </View>
              <View style={styles.flex}>
                <Text variant="title" color={colors.textHeading} numberOfLines={1}>
                  {item.title || item.summaryData?.title || 'Saved summary'}
                </Text>
                <Text variant="labelSm" color={colors.textMuted}>
                  {points} key {points === 1 ? 'concept' : 'concepts'}
                  {date ? ` · ${date}` : ''}
                </Text>
              </View>
              <Pressable
                onPress={() => onDelete(item)}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={`Delete ${item.title || 'saved summary'}`}
              >
                <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
              </Pressable>
            </View>
          </Card>
        );
      })}
    </FadeInView>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  item: { padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});

export default SavedSummaries;
