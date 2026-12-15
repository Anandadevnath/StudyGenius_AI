import { ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '../../components/Text';
import { Badge } from '../../components/Badge';
import { Card } from '../../components/Card';
import { IconButton } from '../../components/IconButton';
import { useTheme } from '../../theme/ThemeProvider';

export function RecentMaterials({ materials, onOpen }) {
  const theme = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      style={styles.scroll}
    >
      {materials.map((m) => (
        <Card key={m.id} style={styles.card} padded={false}>
          <View style={styles.body}>
            <Badge label={m.badge} tone={m.badgeTone} />
            <Text variant="title" color={theme.colors.textHeading} numberOfLines={2}>
              {m.title}
            </Text>
            <Text variant="bodySm" color={theme.colors.textMuted} numberOfLines={1}>
              {m.meta}
            </Text>
          </View>
          <View style={[styles.foot, { borderTopColor: theme.colors.border }]}>
            <Text variant="labelSm" color={theme.colors.textMuted} style={styles.time} numberOfLines={1}>
              Added {m.studided}
            </Text>
            <IconButton
              name="play"
              variant="primarySoft"
              size={16}
              label={`Quiz me on ${m.title}`}
              onPress={() => onOpen?.(m)}
            />
          </View>
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Bleeds to the screen edge so the list reads as scrollable.
  scroll: { marginHorizontal: -16 },
  row: { gap: 12, paddingHorizontal: 16, paddingBottom: 4 },
  card: { width: 240, flex: 1 },
  body: { padding: 14, gap: 8, flex: 1 },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingLeft: 14,
    paddingRight: 8,
    paddingVertical: 6,
    borderTopWidth: 1,
  },
  time: { flex: 1 },
});

export default RecentMaterials;
