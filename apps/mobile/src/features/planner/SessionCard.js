import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Badge } from '../../components/Badge';
import { Card } from '../../components/Card';
import { useTheme } from '../../theme/ThemeProvider';
import { formatTimeRange, sessionDurationMinutes, formatDuration } from '../../stores/plannerStore';

export function SessionCard({ session, onToggleDone, onDelete, onToggleRemind }) {
  const theme = useTheme();
  const { colors } = theme;

  const isDone = Boolean(session.done);
  const statusTone = isDone ? 'success' : 'primary';
  const statusLabel = isDone ? 'Completed' : 'Planned';
  const nodeColor = isDone ? colors.success : colors.primary;
  const nodeIcon = isDone ? 'checkmark' : 'play';
  const timeLabel =
    formatTimeRange(session.startTime, session.endTime) || session.time || 'Any time';
  const duration = formatDuration(sessionDurationMinutes(session.startTime, session.endTime));

  return (
    <View style={styles.row}>
      <View style={styles.timeline}>
        <View style={[styles.node, { backgroundColor: nodeColor }]}>
          <Ionicons name={nodeIcon} size={14} color="#FFFFFF" />
        </View>
        <View
          style={[styles.line, { backgroundColor: isDone ? colors.successSoft : colors.border }]}
        />
      </View>

      <Card
        style={[styles.card, isDone && { backgroundColor: colors.surfaceAlt }]}
        onPress={onToggleDone}
        accessibilityRole="button"
        accessibilityLabel={`${session.title}, ${statusLabel}`}
      >
        <View style={styles.head}>
          <View
            style={[
              styles.timeChip,
              { backgroundColor: isDone ? colors.surface : colors.surfaceAlt },
            ]}
          >
            <Ionicons name="time-outline" size={14} color={colors.textMuted} />
            <Text variant="labelSm" color={colors.textMuted} numberOfLines={1}>
              {timeLabel}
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
          {duration !== '0m' ? <Badge key="duration" label={duration} tone="highlight" /> : null}
        </View>

        <View style={styles.footer}>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onToggleRemind && onToggleRemind();
            }}
            hitSlop={8}
            accessibilityRole="switch"
            accessibilityState={{ checked: Boolean(session.remind) }}
            accessibilityLabel={session.remind ? 'Turn reminder off' : 'Turn reminder on'}
            style={[
              styles.remindBtn,
              { backgroundColor: session.remind ? colors.primarySoft : colors.surfaceAlt },
            ]}
          >
            <Ionicons
              name={session.remind ? 'notifications' : 'notifications-off-outline'}
              size={14}
              color={session.remind ? colors.primary : colors.textMuted}
            />
            <Text variant="labelXs" color={session.remind ? colors.primary : colors.textMuted}>
              {session.remind ? 'Reminder on' : 'Reminder off'}
            </Text>
          </Pressable>

          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onDelete && onDelete(session.id);
            }}
            hitSlop={8}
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
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  timeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    flexShrink: 1,
  },
  title: { marginTop: 2 },
  tags: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  remindBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  iconButton: { padding: 6 },
});

export default SessionCard;
