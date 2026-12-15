import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from './Text';
import { useTheme } from '../theme/ThemeProvider';

export function Badge({ label, tone = 'neutral', icon, style }) {
  const theme = useTheme();
  const { colors } = theme;
  const dark = theme.scheme === 'dark';

  const map = {
    primary: { bg: colors.primarySoft, fg: colors.primary },
    success: { bg: colors.successSoft, fg: colors.success },
    warning: { bg: colors.warningSoft, fg: dark ? colors.warning : '#B45309' },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    ai: { bg: colors.aiAccentSoft, fg: dark ? colors.aiAccent : '#0E7490' },
    highlight: { bg: colors.aiHighlightSoft, fg: colors.aiHighlight },
    glass: { bg: 'rgba(255,255,255,0.18)', fg: '#FFFFFF' },
    neutral: { bg: colors.surfaceAlt, fg: theme.colors.textBody },
  }[tone] ?? { bg: colors.surfaceAlt, fg: colors.textBody };

  return (
    <View style={[styles.base, { backgroundColor: map.bg, borderRadius: theme.radii.pill }, style]}>
      {icon ? <Ionicons name={icon} size={12} color={map.fg} style={styles.icon} /> : null}
      <Text variant="labelSm" color={map.fg}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  icon: { marginRight: 5 },
});

export default Badge;
