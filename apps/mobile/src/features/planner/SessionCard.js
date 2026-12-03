import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Badge } from '../../components/Badge';
import { Card } from '../../components/Card';
import { useTheme } from '../../theme/ThemeProvider';
import { formatTimeRange } from '../../stores/plannerStore';

export function SessionCard({ session, onToggleDone, onDelete, onToggleRemind }) {
  const theme = useTheme();
  const { colors } = theme;

  const isDone = Boolean(session.done);
  const statusTone = isDone ? 'success' : 'primary';
  const statusLabel = isDone ? 'Completed' : 'Up Next';
  const nodeColor = isDone ? colors.success : colors.primary;
  const nodeIcon = isDone ? 'checkmark' : 'play';
  const remindLabel = session.remind ? '🔔 Reminder ON' : '🔔 Reminder OFF';
  const remindTone = session.remind ? 'primary' : 'neutral';

  return (
    <View style={styles.row}>
      <View style={styles.timeline}>
        <View
          style={[
            styles.node,
            { backgroundColor: nodeColor },
          ]}
        >
          <Ionicons name={nodeIcon} size={14} color="#FFFFFF" />
        </View>
        <View style={[styles.line, { backgroundColor: colors.border }]} />
      </View>

      <Card
        style={styles.card}
        onPress={onToggleDone}
        accessibilityRole="button"
        accessibilityLabel={session.title}
      >
        <View style={styles.head}>
          <View style={styles.timeRow}>
            <Ionicons name="time-outline" size={14} color={colors.textMuted} />
            <Text variant="labelSm" color={colors.textMuted}>
              {formatTimeRange(session.startTime, session.endTime) || session.time}
            </Text>
          </View>
          <Badge label={statusLabel} tone={statusTone} />
        </View>
        <Text variant="title" color={colors.textHeading} numberOfLines={2} style={styles.title}>
          {session.title}
        </Text>
        <View style={styles.tags}>
          {session.subject ? <Badge key="subject" label={session.subject} tone="neutral" /> : null}
          {session.topic ? <Badge key="topic" label={session.topic} tone="neutral" /> : null}
          <Pressable
            onPress={onToggleRemind}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={remindLabel}
            style={styles.remindWrap}
          >
            <Badge label={remindLabel} tone={remindTone} />
          </Pressable>
        </View>
        <View style={styles.actions}>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onDelete && onDelete(session.id);
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${session.title}`}
            style={styles.iconButton}
          >
            <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
          </Pressable>
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  timeline: { alignItems: 'center', width: 32 },
  node: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  line: { width: 2, flex: 1, marginVertical: 4 },
  card: { flex: 1, gap: 10, marginBottom: 14 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { marginTop: 2 },
  tags: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 2 },
  remindWrap: { marginLeft: 4 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', marginTop: 4 },
  iconButton: { padding: 6 },
});

export default SessionCard;
