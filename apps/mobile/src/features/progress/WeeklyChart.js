import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Card } from '../../components/Card';
import { useTheme } from '../../theme/ThemeProvider';

/** A bar that grows from zero to its height whenever the height changes. */
function GrowingBar({ height, color }) {
  const grown = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(grown, {
      toValue: height,
      duration: 550,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [height, grown]);
  return <Animated.View style={[styles.bar, { height: grown, backgroundColor: color }]} />;
}

export function WeeklyChart({ data, onPrev, onNext, canNext = false }) {
  const theme = useTheme();
  const { colors } = theme;
  const [selectedKey, setSelectedKey] = useState(null);
  // A bar picked earlier should not stay highlighted once the data changes.
  useEffect(() => setSelectedKey(null), [data]);
  const selected = data.bars.find((bar) => bar.key === selectedKey) ?? null;

  return (
    <Card style={styles.base}>
      <View style={styles.head}>
        <Pressable
          onPress={onPrev}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Previous week"
          style={styles.navBtn}
        >
          <Ionicons name="chevron-back" size={18} color={colors.textMuted} />
        </Pressable>
        <View style={styles.headText}>
          <Text variant="headlineSm" color={colors.textHeading}>
            {data.title}
          </Text>
          <Text variant="labelSm" color={colors.textMuted}>
            {data.sub}
          </Text>
        </View>
        <Pressable
          onPress={onNext}
          disabled={!canNext}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Next week"
          accessibilityState={{ disabled: !canNext }}
          style={[styles.navBtn, !canNext && styles.navDisabled]}
        >
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      </View>

      <View style={styles.chart}>
        {data.bars.map((bar) => {
          const isSelected = bar.key === selectedKey;
          const barColor = isSelected
            ? colors.aiHighlight
            : bar.peak
              ? colors.primary
              : colors.primarySoft;

          return (
            <Pressable
              key={bar.key}
              onPress={() => setSelectedKey(isSelected ? null : bar.key)}
              style={styles.barCol}
              accessibilityRole="button"
              accessibilityLabel={`${bar.detail}. ${bar.label} studied.`}
              accessibilityState={{ selected: isSelected }}
              hitSlop={6}
            >
              <Text
                variant="labelXs"
                color={isSelected || bar.peak ? colors.primary : colors.textMuted}
              >
                {bar.label}
              </Text>
              <View style={[styles.barTrack, { backgroundColor: colors.surfaceAlt }]}>
                <GrowingBar
                  height={bar.value > 0 ? Math.max(6, 90 * bar.value) : 0}
                  color={barColor}
                />
              </View>
              <Text variant="labelSm" color={isSelected ? colors.primary : colors.textMuted}>
                {bar.day}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.detail, { backgroundColor: colors.surfaceAlt }]}>
        <Ionicons
          name={selected ? 'calendar-outline' : 'information-circle-outline'}
          size={15}
          color={selected ? colors.primary : colors.textMuted}
        />
        <Text
          variant="labelSm"
          color={selected ? colors.textHeading : colors.textMuted}
          style={styles.detailText}
          numberOfLines={2}
        >
          {selected
            ? selected.detail
            : data.completedCount > 0
              ? 'Tap a bar to see that day’s sessions.'
              : 'No completed sessions in the last 7 days yet.'}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  base: { gap: 14 },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  headText: { flex: 1, gap: 2, alignItems: 'center' },
  navBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navDisabled: { opacity: 0.3 },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 140,
  },
  barCol: { alignItems: 'center', gap: 6, flex: 1, justifyContent: 'flex-end', height: '100%' },
  barTrack: {
    width: 18,
    height: 90,
    borderRadius: 6,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  bar: { width: '100%', borderRadius: 6 },
  detail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  detailText: { flex: 1 },
});

export default WeeklyChart;
