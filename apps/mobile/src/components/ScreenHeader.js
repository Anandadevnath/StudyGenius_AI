import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Text } from './Text';
import { ProfileAvatar } from './ProfileAvatar';
import { useTheme } from '../theme/ThemeProvider';

export function ScreenHeader({ title, eyebrow = 'STUDYGENIUS AI', showBell = true, showAvatar = true, style }) {
  const theme = useTheme();
  const router = useRouter();

  return (
    <View style={[styles.base, style]}>
      <View style={styles.titleWrap}>
        <View style={styles.mark}>
          <Ionicons name="school" size={16} color={theme.colors.primary} />
        </View>
        <View>
          <Text variant="labelXs" color={theme.colors.primary} style={styles.eyebrow}>
            {eyebrow}
          </Text>
          <Text variant="headlineSm" color={theme.colors.textHeading}>
            {title}
          </Text>
        </View>
      </View>
      <View style={styles.actions}>
        {showBell ? (
          <Pressable
            onPress={() => router.push('/notifications')}
            accessibilityRole="button"
            accessibilityLabel="View upcoming reminders"
            hitSlop={10}
            style={styles.bellButton}
          >
            <Ionicons name="notifications-outline" size={22} color={theme.colors.textHeading} />
          </Pressable>
        ) : null}
        {showAvatar ? <ProfileAvatar size={38} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  titleWrap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: { letterSpacing: 1, marginBottom: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  bellButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20 },
});

export default ScreenHeader;
