import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Card } from '../../components/Card';
import { useTheme } from '../../theme/ThemeProvider';

const TONE_BG = { primary: 'primarySoft', ai: 'aiAccentSoft', highlight: 'aiHighlightSoft' };
const TONE_FG = { primary: 'primary', ai: 'aiAccent', highlight: 'aiHighlight' };

const COLUMNS = 2;

/** Splits the actions into fixed rows so every tile gets an identical width. */
function toRows(items, columns) {
  const rows = [];
  for (let index = 0; index < items.length; index += columns) {
    rows.push(items.slice(index, index + columns));
  }
  return rows;
}

export function QuickActions({ actions, onAction }) {
  const theme = useTheme();
  const rows = toRows(actions, COLUMNS);

  return (
    <View style={styles.grid}>
      {rows.map((row, rowIndex) => (
        <View key={`row-${rowIndex}`} style={styles.row}>
          {row.map((action) => (
            <Card
              key={action.key}
              containerStyle={styles.cell}
              style={styles.tile}
              onPress={() => onAction?.(action.key)}
            >
              <View style={[styles.icon, { backgroundColor: theme.colors[TONE_BG[action.tone]] }]}>
                <Ionicons name={action.icon} size={20} color={theme.colors[TONE_FG[action.tone]]} />
              </View>
              <Text
                variant="title"
                color={theme.colors.textHeading}
                style={styles.label}
                numberOfLines={2}
              >
                {action.label}
              </Text>
              <Text
                variant="labelSm"
                color={theme.colors.textMuted}
                style={styles.sub}
                numberOfLines={2}
              >
                {action.sub}
              </Text>
            </Card>
          ))}
          {row.length < COLUMNS
            ? Array.from({ length: COLUMNS - row.length }, (_, index) => (
                <View key={`spacer-${index}`} style={styles.cell} />
              ))
            : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  cell: { flex: 1 },
  // 16 matches the design system's large spacing step; the fixed text block
  // heights keep every tile the same size when a label wraps to one line.
  tile: { flex: 1, minHeight: 166, padding: 16, gap: 8 },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  label: { minHeight: 44, marginTop: 2 },
  sub: { minHeight: 32 },
});

export default QuickActions;
