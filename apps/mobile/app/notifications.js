import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../src/components/Screen';
import { ScreenHeader } from '../src/components/ScreenHeader';
import { Card } from '../src/components/Card';
import { Text } from '../src/components/Text';
import { Button } from '../src/components/Button';
import { useTheme } from '../src/theme/ThemeProvider';
import { useAuthStore } from '../src/stores/authStore';
import { getScheduledReminders } from '../src/services/notifications/studyReminder';

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const ownerUid = user?.uid;
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setReminders(await getScheduledReminders(ownerUid));
    } catch (_error) {
      setError('Could not load reminders on this device. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [ownerUid]);

  useFocusEffect(useCallback(() => {
    refresh();
  }, [refresh]));

  return (
    <Screen padded>
      <ScreenHeader title="Reminders" showBell={false} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.heading}>
          <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="notifications" size={21} color={colors.primary} />
          </View>
          <View style={styles.headingCopy}>
            <Text variant="title" color={colors.textHeading}>Upcoming reminders</Text>
            <Text variant="bodySm" color={colors.textMuted}>Scheduled on this device</Text>
          </View>
          <Pressable onPress={refresh} accessibilityRole="button" accessibilityLabel="Refresh reminders" hitSlop={10}>
            <Ionicons name="refresh" size={20} color={colors.primary} />
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.state}><ActivityIndicator color={colors.primary} /></View>
        ) : error ? (
          <Card style={styles.stateCard}>
            <Text variant="body" color={colors.danger}>{error}</Text>
            <Button title="Try again" onPress={refresh} style={styles.retry} />
          </Card>
        ) : reminders.length ? reminders.map((reminder) => (
          <Card key={reminder.id} style={styles.reminderCard}>
            <View style={[styles.itemIcon, { backgroundColor: colors.surfaceAlt }]}>
              <Ionicons
                name={reminder.kind === 'daily-study-reminder' ? 'repeat' : 'time-outline'}
                size={19}
                color={colors.primary}
              />
            </View>
            <View style={styles.itemCopy}>
              <Text variant="title" color={colors.textHeading}>{reminder.title}</Text>
              <Text variant="bodySm" color={colors.textMuted}>
                {reminder.daily
                  ? 'Every day at 6:00 PM'
                  : reminder.date?.toLocaleString(undefined, {
                      weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
                    }) ?? 'Upcoming'}
              </Text>
              <Text variant="bodySm" color={colors.textBody}>{reminder.body}</Text>
            </View>
          </Card>
        )) : (
          <Card style={styles.emptyCard}>
            <Ionicons name="notifications-off-outline" size={26} color={colors.textMuted} />
            <Text variant="title" color={colors.textHeading}>No reminders scheduled</Text>
            <Text variant="bodySm" color={colors.textMuted} style={styles.emptyCopy}>
              Turn on the daily reminder in Profile or enable a reminder on a planner session.
            </Text>
            <Button title="Open profile" onPress={() => router.push('/(tabs)/profile')} style={styles.retry} />
          </Card>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12, paddingBottom: 24 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  headingCopy: { flex: 1, gap: 2 },
  icon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  state: { paddingVertical: 48, alignItems: 'center' },
  stateCard: { padding: 18, gap: 12 },
  reminderCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 16 },
  itemIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  itemCopy: { flex: 1, gap: 4 },
  emptyCard: { alignItems: 'center', gap: 10, padding: 24, marginTop: 20 },
  emptyCopy: { textAlign: 'center' },
  retry: { marginTop: 2 },
});
