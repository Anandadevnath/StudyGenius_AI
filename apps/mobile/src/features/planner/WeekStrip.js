import { useMemo, useRef } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { useTheme } from '../../theme/ThemeProvider';

export function WeekStrip({
  days,
  activeKey,
  onSelectDay,
  todayKey,
  sessionCounts = {},
  onSelectToday,
  onChangeWeek,
}) {
  const theme = useTheme();
  const { colors } = theme;

  const firstKey = days[0]?.key;
  const lastKey = days[days.length - 1]?.key;
  const monthLabel = (() => {
    if (!firstKey || !lastKey) return '';
    const first = new Date(`${firstKey}T12:00:00`);
    const last = new Date(`${lastKey}T12:00:00`);
    if (first.getMonth() === last.getMonth()) {
      return first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    }
    const start = first.toLocaleDateString(undefined, { month: 'short' });
    const end = last.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
    return `${start} – ${end}`;
  })();

  // Swipe the day row left/right to change week.
  const changeWeekRef = useRef(onChangeWeek);
  changeWeekRef.current = onChangeWeek;
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) =>
          Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderRelease: (_e, g) => {
          if (g.dx <= -50) changeWeekRef.current?.(1);
          else if (g.dx >= 50) changeWeekRef.current?.(-1);
        },
      }),
    [],
  );
  const isCurrentWeek = days.some((d) => d.key === todayKey);

  return (
    <View style={[styles.base, { backgroundColor: colors.surface }]}>
      <View style={styles.head}>
        <View style={styles.nav}>
          <Pressable
            onPress={() => onChangeWeek?.(-1)}
            hitSlop={8}
            style={styles.navBtn}
            accessibilityRole="button"
            accessibilityLabel="Previous week"
          >
            <Ionicons name="chevron-back" size={18} color={colors.textMuted} />
          </Pressable>
          <View style={styles.monthWrap}>
            <Text variant="labelXs" color={colors.textMuted} style={styles.eyebrow}>
              {isCurrentWeek ? 'THIS WEEK' : 'WEEK OF'}
            </Text>
            <Text variant="title" color={colors.textHeading}>
              {monthLabel}
            </Text>
          </View>
          <Pressable
            onPress={() => onChangeWeek?.(1)}
            hitSlop={8}
            style={styles.navBtn}
            accessibilityRole="button"
            accessibilityLabel="Next week"
          >
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        </View>

        <Pressable
          onPress={onSelectToday}
          style={[
            styles.todayBtn,
            { backgroundColor: isCurrentWeek ? colors.primarySoft : colors.surfaceAlt },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Jump to today"
        >
          <Ionicons
            name="today-outline"
            size={14}
            color={isCurrentWeek ? colors.primary : colors.textMuted}
          />
          <Text variant="labelSm" color={isCurrentWeek ? colors.primary : colors.textMuted}>
            Today
          </Text>
        </Pressable>
      </View>

      <View style={styles.days} {...swipe.panHandlers}>
        {days.map((d) => {
          const active = d.key === activeKey;
          const isToday = d.key === todayKey;
          const count = sessionCounts[d.key] ?? 0;
          const dots = Math.min(count, 3);

          return (
            <Pressable
              key={d.key}
              onPress={() => onSelectDay && onSelectDay(d.key)}
              accessibilityRole="button"
              accessibilityLabel={`Select ${d.day} ${d.date}${
                count ? `, ${count} session${count === 1 ? '' : 's'}` : ''
              }`}
              style={styles.dayPressable}
              hitSlop={4}
            >
              <Text
                variant="labelXs"
                color={active ? colors.primary : colors.textMuted}
                style={styles.dayLabel}
              >
                {d.day}
              </Text>
              <View
                style={[
                  styles.dateBox,
                  active && { backgroundColor: colors.primary },
                  !active && isToday && { borderColor: colors.primary, borderWidth: 1.5 },
                ]}
              >
                <Text variant="title" color={active ? '#FFFFFF' : colors.textHeading}>
                  {d.date}
                </Text>
              </View>
              <View style={styles.dotRow}>
                {Array.from({ length: dots }).map((_, index) => (
                  <View
                    key={index}
                    style={[
                      styles.dot,
                      { backgroundColor: active ? colors.primary : colors.aiAccent },
                    ]}
                  />
                ))}
                {count === 0 ? <View style={styles.dotPlaceholder} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { padding: 14, borderRadius: 20, gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  navBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthWrap: { flex: 1, alignItems: 'center', gap: 1 },
  eyebrow: { letterSpacing: 0.8 },
  todayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  dayPressable: { flex: 1, alignItems: 'center', gap: 5 },
  dayLabel: { letterSpacing: 0.5 },
  dateBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0,
  },
  dotRow: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 5 },
  dot: { width: 4, height: 4, borderRadius: 2 },
  dotPlaceholder: { width: 4, height: 4 },
});

export default WeekStrip;
