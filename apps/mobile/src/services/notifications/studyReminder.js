import { Platform } from 'react-native';
import { isRunningInExpoGo } from 'expo';

const CHANNEL_ID = 'study-reminders';
let notificationsModule = null;

async function getNotifications() {
  if (!notificationsModule) {
    // Import only local-notification APIs. The package barrel also imports
    // Android push-topic support, whose native module is intentionally absent
    // from Expo Go and can otherwise crash the whole profile screen.
    const [permissions, getScheduled, schedule, cancel] = await Promise.all([
      import('expo-notifications/build/NotificationPermissions'),
      import('expo-notifications/build/getAllScheduledNotificationsAsync'),
      import('expo-notifications/build/scheduleNotificationAsync'),
      import('expo-notifications/build/cancelScheduledNotificationAsync'),
    ]);
    notificationsModule = {
      ...permissions,
      ...getScheduled,
      ...schedule,
      ...cancel,
    };

    // Expo Go does not provide a reliable channel manager across SDK releases.
    // Local reminders work on its default channel; custom builds get a named
    // channel and can request it explicitly in the trigger.
    if (Platform.OS === 'android' && !isRunningInExpoGo()) {
      const [channel, channelTypes] = await Promise.all([
        import('expo-notifications/build/setNotificationChannelAsync'),
        import('expo-notifications/build/NotificationChannelManager.types'),
      ]);
      notificationsModule = { ...notificationsModule, ...channel, ...channelTypes };
    }
  }
  return notificationsModule;
}

export async function enableStudyReminder() {
  if (Platform.OS === 'web') {
    throw new Error('Daily reminders are available in the iOS and Android apps.');
  }

  const Notifications = await getNotifications();
  const hasCustomChannel = Platform.OS === 'android' && !isRunningInExpoGo();
  if (hasCustomChannel) {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Study reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  const current = await Notifications.getPermissionsAsync();
  const permission = current.granted
    ? current
    : await Notifications.requestPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Allow notifications in device settings to turn on study reminders.');
  }

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((item) => item.content?.data?.kind === 'daily-study-reminder')
      .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)),
  );

  return Notifications.scheduleNotificationAsync({
    content: {
      title: 'Time for a study session',
      body: 'A few focused minutes can keep your learning on track.',
      data: { kind: 'daily-study-reminder' },
    },
    trigger: {
      type: 'daily',
      hour: 18,
      minute: 0,
      ...(hasCustomChannel ? { channelId: CHANNEL_ID } : {}),
    },
  });
}

export async function disableStudyReminder(notificationId) {
  if (Platform.OS === 'web') return;
  const Notifications = await getNotifications();

  if (notificationId) {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  }
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((item) => item.content?.data?.kind === 'daily-study-reminder')
      .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)),
  );
}
