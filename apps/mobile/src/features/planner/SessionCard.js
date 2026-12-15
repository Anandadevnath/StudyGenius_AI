import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Badge } from '../../components/Badge';
import { Card } from '../../components/Card';
import { useTheme } from '../../theme/ThemeProvider';
import { formatTimeRange, sessionDurationMinutes, formatDuration } from '../../stores/plannerStore';

export function SessionCard({
  session,
  overdue = false,
  onToggleDone,
  onEdit,
  onDuplicate,
  onMoveToTomorrow,
  onDelete,
  onToggleRemind,
}) {
  const theme = useTheme();
  const { colors } = theme;

  const isDone = Boolean(session.done);

  // The timeline node pops when a session becomes done (not on first render).
  const pop = useRef(new Animated.Value(1)).current;
  const wasDone = useRef(isDone);
  useEffect(() => {
    if (isDone && !wasDone.current) {
      Animated.sequence([
        Animated.spring(pop, { toValue: 1.35, useNativeDriver: true, speed: 40, bounciness: 14 }),
        Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 20 }),
      ]).start();
    }
    wasDone.current = isDone;
  }, [isDone, pop]);
  const statusTone = isDone ? 'success' : overdue ? 'danger' : 'primary';
  const statusLabel = isDone ? 'Completed' : overdue ? 'Missed' : 'Planned';
  const nodeColor = isDone ? colors.success : overdue ? colors.danger : colors.primary;
  const nodeIcon = isDone ? 'checkmark' : overdue ? 'alert' : 'play';
  const timeLabel =
    formatTimeRange(session.startTime, session.endTime) || session.time || 'Any time';
  const duration = formatDuration(sessionDurationMinutes(session.startTime, session.endTime));

  return (
    <View style={styles.row}>
      <View style={styles.timeline}>
        <Pressable
          onPress={onToggleDone}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={isDone ? `Mark ${session.title} as not done` : `Mark ${session.title} as done`}
        >
          <Animated.View
            style={[styles.node, { backgroundColor: nodeColor, transform: [{ scale: pop }] }]}
          >
            <Ionicons name={nodeIcon} size={14} color="#FFFFFF" />
          </Animated.View>
        </Pressable>
        <View
          style={[styles.line, { backgroundColor: isDone ? colors.successSoft : colors.border }]}
        />
      </View>

      <Card
        style={[styles.card, isDone && { backgroundColor: colors.surfaceAlt }]}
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
            onPress={onToggleDone}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={isDone ? `Mark ${session.title} as not done` : `Mark ${session.title} as done`}
            style={[
              styles.remindBtn,
              { backgroundColor: isDone ? colors.successSoft : colors.primary },
            ]}
          >
            <Ionicons
              name={isDone ? 'arrow-undo' : 'checkmark'}
              size={14}
              color={isDone ? colors.success : '#FFFFFF'}
            />
            <Text variant="labelXs" color={isDone ? colors.success : '#FFFFFF'}>
              {isDone ? 'Undo' : 'Mark done'}
            </Text>
          </Pressable>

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
            {session.remind ? (
              <Text variant="labelXs" color={colors.primary}>
                Reminder on
              </Text>
            ) : null}
          </Pressable>

          <View style={styles.actions}>
            {[
              { icon: 'create-outline', label: 'Edit', onPress: onEdit },
              { icon: 'copy-outline', label: 'Copy to tomorrow', onPress: onDuplicate },
              { icon: 'trash-outline', label: 'Delete', onPress: onDelete },
            ].map((action) => (
              <Pressable
                key={action.icon}
                onPress={action.onPress}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`${action.label} ${session.title}`}
                style={styles.iconButton}
              >
                <Ionicons name={action.icon} size={17} color={colors.textMuted} />
              </Pressable>
            ))}
          </View>
        </View>

        {overdue && !isDone && onMoveToTomorrow ? (
          <Pressable
            onPress={onMoveToTomorrow}
            accessibilityRole="button"
            accessibilityLabel={`Move ${session.title} to tomorrow`}
            style={[styles.moveBtn, { backgroundColor: colors.dangerSoft }]}
          >
            <Ionicons name="arrow-forward-circle-outline" size={16} color={colors.danger} />
            <Text variant="labelSm" color={colors.danger}>
              Move to tomorrow
            </Text>
          </Pressable>
        ) : null}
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
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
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
  actions: { flexDirection: 'row', alignItems: 'center', marginLeft: 'auto' },
  iconButton: { padding: 6 },
  moveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 12,
  },
});

export default SessionCard;
