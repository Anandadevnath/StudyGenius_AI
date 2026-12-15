import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Badge } from '../../components/Badge';
import { useTheme } from '../../theme/ThemeProvider';
import { palettes } from '../../theme/colors';

// The buttons stay white in both schemes, so their content uses the light
// scheme's colors; the dark scheme's are too faint on white.
const BUTTON_BG = '#FFFFFF';
const BUTTON_FG = palettes.light.textHeading;
const BUTTON_ICON = palettes.light.primary;

function ToolButton({ icon, label, onPress }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.tool, { opacity: pressed ? 0.9 : 1 }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={20} color={BUTTON_ICON} />
      <Text variant="title" color={BUTTON_FG} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Home hero: two big, clearly named entry points to the AI tools. */
export function CopilotCard({ onSummaryPress, onQuizPress }) {
  const theme = useTheme();

  return (
    <View style={[styles.base, { backgroundColor: theme.colors.copilotFrom }]}>
      <Badge icon="sparkles" label="StudyGenius Copilot" tone="glass" style={styles.badge} />
      <Text variant="headlineMd" color="#FFFFFF" style={styles.title}>
        What do you want to do?
      </Text>
      <Text variant="bodySm" color="rgba(255,255,255,0.85)">
        Turn your notes into a summary or a practice quiz.
      </Text>
      <View style={styles.tools}>
        <ToolButton icon="reader" label="AI Summary" onPress={onSummaryPress} />
        <ToolButton icon="help-circle" label="AI Quiz" onPress={onQuizPress} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: 22, padding: 18, gap: 10 },
  badge: { backgroundColor: 'rgba(255,255,255,0.18)', alignSelf: 'flex-start' },
  title: { marginTop: 4 },
  tools: { flexDirection: 'row', gap: 12, marginTop: 6 },
  tool: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: BUTTON_BG,
    borderRadius: 14,
    paddingHorizontal: 12,
  },
});

export default CopilotCard;
