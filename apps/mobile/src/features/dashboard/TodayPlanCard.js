import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Card } from '../../components/Card';
import { useTheme } from '../../theme/ThemeProvider';
import { formatTimeRange } from '../../stores/plannerStore';

const MAX_ROWS = 3;

/** Today's planner sessions in time order, or a prompt to plan the day. */
export function TodayPlanCard({ sessions, onPress }) {
  const { colors } = useTheme();
  const sorted = [...sessions].sort((a, b) =>
    String(a.startTime || '99:99').localeCompare(String(b.startTime || '99:99')),
  );
  const shown = sorted.slice(0, MAX_ROWS);
  const extra = sorted.length - shown.length;

  return (
    <Card padded={false} onPress={onPress} accessibilityLabel="Open study planner">
      {shown.length === 0 ? (
        <View style={styles.empty}>
          <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="calendar-outline" size={20} color={colors.primary} />
          </View>
          <View style={styles.flex}>
            <Text variant="title" color={colors.textHeading}>
              Plan your day
            </Text>
            <Text variant="labelSm" color={colors.textMuted}>
              Add a study session or let AI build a plan.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </View>
      ) : (
        <View style={styles.list}>
          {shown.map((session) => {
            const done = Boolean(session.done);
            const time = formatTimeRange(session.startTime, session.endTime) || 'Any time';
            return (
              <View key={session.id} style={styles.item}>
                <Ionicons
                  name={done ? 'checkmark-circle' : 'ellipse-outline'}
                  size={22}
                  color={done ? colors.success : colors.textMuted}
                />
                <View style={styles.flex}>
                  <Text
                    variant="title"
                    color={done ? colors.textMuted : colors.textHeading}
                    numberOfLines={1}
                    style={done ? styles.done : null}
                  >
                    {session.title}
                  </Text>
                  <Text variant="labelSm" color={colors.textMuted} numberOfLines={1}>
                    {time}
                  </Text>
                </View>
              </View>
            );
          })}
          {extra > 0 ? (
            <Pressable onPress={onPress} accessibilityRole="button" style={styles.more}>
              <Text variant="labelSm" color={colors.primary}>
                {`+${extra} more in Planner`}
              </Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  empty: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  emptyIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 14, gap: 12 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  done: { textDecorationLine: 'line-through' },
  more: { paddingLeft: 34 },
});

export default TodayPlanCard;
