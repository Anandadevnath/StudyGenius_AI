import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Button } from '../../components/Button';
import { FadeInView } from '../../components/FadeInView';
import { useTheme } from '../../theme/ThemeProvider';

const COPY = {
  empty: {
    icon: 'cloud-upload-outline',
    title: 'No notes yet',
    body: 'Photograph a page or pick an image. Then quiz yourself on it.',
  },
  nomatch: {
    icon: 'search-outline',
    title: 'No matching notes',
    body: 'Try another search or category.',
  },
  error: {
    icon: 'cloud-offline-outline',
    title: 'Could not load your library',
    body: null,
  },
};

/** Centered state for an empty library, an empty search, or a load failure. */
export function LibraryEmptyState({ variant, message, actionLabel, actionIcon, onAction }) {
  const { colors } = useTheme();
  const copy = COPY[variant];
  const tint = variant === 'error' ? colors.danger : colors.textMuted;

  return (
    <FadeInView style={styles.wrap}>
      <View style={[styles.icon, { backgroundColor: variant === 'error' ? colors.dangerSoft : colors.surfaceAlt }]}>
        <Ionicons name={copy.icon} size={38} color={tint} />
      </View>
      <Text variant="title" color={colors.textHeading}>
        {copy.title}
      </Text>
      <Text variant="body" color={colors.textMuted} style={styles.body}>
        {message ?? copy.body}
      </Text>
      {onAction ? <Button label={actionLabel} icon={actionIcon} fullWidth={false} onPress={onAction} /> : null}
    </FadeInView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 32 },
  icon: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  body: { textAlign: 'center' },
});

export default LibraryEmptyState;
