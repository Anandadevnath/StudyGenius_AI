import { Platform } from 'react-native';
import { isRunningInExpoGo } from 'expo';

const CHANNEL_ID = 'study-reminders';
let notificationsPromise;

async function getNotifications() {
  if (!notificationsPromise) {
    notificationsPromise = (async () => {
      // Import local APIs directly: the barrel also loads optional Android push
      // modules that are missing in Expo Go.
      const [permissions, getScheduled, schedule, cancel] = await Promise.all([
        import('expo-notifications/build/NotificationPermissions'),
        import('expo-notifications/build/getAllScheduledNotificationsAsync'),
        import('expo-notifications/build/scheduleNotificationAsync'),
        import('expo-notifications/build/cancelScheduledNotificationAsync'),
      ]);
      const [permissionTypes] = await Promise.all([
        import('expo-notifications/build/NotificationPermissions.types'),
      ]);
      const api = { ...permissions, ...permissionTypes, ...getScheduled, ...schedule, ...cancel };
      if (Platform.OS === 'android' && !isRunningInExpoGo()) {
        try {
          const [channel, types] = await Promise.all([
            import('expo-notifications/build/setNotificationChannelAsync'),
            import('expo-notifications/build/NotificationChannelManager.types'),
          ]);
          Object.assign(api, channel, types);
        } catch (_error) {
          // Android's default channel still supports local notifications.
        }
      }
      return api;
    })().catch((error) => {
      notificationsPromise = null;
      throw error;
    });
  }
  return notificationsPromise;
}

export async function ensureNotificationPermission() {
  if (Platform.OS === 'web') {
    throw new Error('Reminders are available in the iOS and Android apps.');
  }
  const notifications = await getNotifications();
  const current = await notifications.getPermissionsAsync();
  if (current.granted || current.ios?.status === notifications.IosAuthorizationStatus?.PROVISIONAL) {
    return true;
  }
  const requested = await notifications.requestPermissionsAsync();
  if (!requested.granted && requested.ios?.status !== notifications.IosAuthorizationStatus?.PROVISIONAL) {
    throw new Error('Allow notifications in device settings to turn on reminders.');
  }
  return true;
}

async function prepareChannel() {
  const notifications = await getNotifications();
  const hasCustomChannel = Platform.OS === 'android' && !isRunningInExpoGo() &&
    typeof notifications.setNotificationChannelAsync === 'function';
  if (hasCustomChannel) {
    try {
      await notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Study reminders',
        importance: notifications.AndroidImportance?.DEFAULT,
      });
    } catch (_error) {
      return { notifications, channelId: undefined };
    }
  }
  return { notifications, channelId: hasCustomChannel ? CHANNEL_ID : undefined };
}

function channelTrigger(channelId, trigger) {
  return channelId ? { ...trigger, channelId } : trigger;
}

async function cancelWhere(predicate, exceptId) {
  const notifications = await getNotifications();
  const scheduled = await notifications.getAllScheduledNotificationsAsync();
  await Promise.all(scheduled.filter((item) => item.identifier !== exceptId && predicate(item)).map((item) =>
    notifications.cancelScheduledNotificationAsync(item.identifier),
  ));
}

export async function enableStudyReminder(ownerUid, { hour = 18, minute = 0 } = {}) {
  await ensureNotificationPermission();
  const { notifications, channelId } = await prepareChannel();
  const id = await notifications.scheduleNotificationAsync({
    content: {
      title: 'Time for a study session',
      body: 'A few focused minutes can keep your learning on track.',
      data: { kind: 'daily-study-reminder', ownerUid: ownerUid ?? null },
    },
    trigger: channelTrigger(channelId, { type: 'daily', hour, minute }),
  });
  await cancelWhere((item) => {
    const data = item.content?.data;
    return data?.kind === 'daily-study-reminder' && (!ownerUid || !data.ownerUid || data.ownerUid === ownerUid);
  }, id);
  return id;
}

export async function disableStudyReminder(notificationId, ownerUid) {
  if (Platform.OS === 'web') return;
  const notifications = await getNotifications();
  if (notificationId) await notifications.cancelScheduledNotificationAsync(notificationId).catch(() => {});
  await cancelWhere((item) => {
    const data = item.content?.data;
    return data?.kind === 'daily-study-reminder' && (!ownerUid || !data.ownerUid || data.ownerUid === ownerUid);
  });
}

/** Cancels every reminder this account scheduled on the device (used on sign-out). */
export async function cancelAllReminders(ownerUid) {
  if (!ownerUid || Platform.OS === 'web') return;
  await cancelWhere((item) => {
    const data = item.content?.data;
    return ['daily-study-reminder', 'planner-session-reminder'].includes(data?.kind) && data.ownerUid === ownerUid;
  });
}

function sessionStart(session) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(session.date ?? '') || !/^\d{2}:\d{2}$/.test(session.startTime ?? '')) {
    return null;
  }
  const [year, month, day] = session.date.split('-').map(Number);
  const [hours, minutes] = session.startTime.split(':').map(Number);
  const date = new Date(year, month - 1, day, hours, minutes, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function cancelPlannerReminder({ ownerUid, sessionId }) {
  if (!ownerUid || !sessionId || Platform.OS === 'web') return;
  await cancelWhere((item) => {
    const data = item.content?.data;
    return data?.kind === 'planner-session-reminder' && data.ownerUid === ownerUid && data.sessionId === sessionId;
  });
}

export async function schedulePlannerReminder(session, { requestPermission = false } = {}) {
  if (!session?.ownerUid || !session?.id) throw new Error('Save the session before setting its reminder.');
  if (!session.remind || session.done) {
    await cancelPlannerReminder({ ownerUid: session.ownerUid, sessionId: session.id });
    return null;
  }
  if (requestPermission) await ensureNotificationPermission();
  else {
    const notifications = await getNotifications();
    const permission = await notifications.getPermissionsAsync();
    if (!permission.granted && permission.ios?.status !== notifications.IosAuthorizationStatus?.PROVISIONAL) return null;
  }
  const start = sessionStart(session);
  if (!start) throw new Error('Add a valid start date and time before setting a reminder.');
  const reminderAt = new Date(Math.max(Date.now() + 1000, start.getTime() - 10 * 60 * 1000));
  if (start.getTime() <= Date.now()) {
    throw new Error('This session has already started. Choose a future time for its reminder.');
  }
  const { notifications, channelId } = await prepareChannel();
  const id = await notifications.scheduleNotificationAsync({
    content: {
      title: `Upcoming study session: ${session.title}`,
      body: session.subject ? `${session.subject} starts soon.` : 'Your study session starts soon.',
      data: { kind: 'planner-session-reminder', ownerUid: session.ownerUid, sessionId: session.id },
    },
    trigger: channelTrigger(channelId, { type: 'date', date: reminderAt }),
  });
  await cancelWhere((item) => {
    const data = item.content?.data;
    return data?.kind === 'planner-session-reminder' && data.ownerUid === session.ownerUid && data.sessionId === session.id;
  }, id);
  return id;
}

export async function reconcilePlannerReminders(ownerUid, sessions) {
  if (!ownerUid || Platform.OS === 'web') return;
  const notifications = await getNotifications();
  const permission = await notifications.getPermissionsAsync();
  if (!permission.granted && permission.ios?.status !== notifications.IosAuthorizationStatus?.PROVISIONAL) return;
  const active = new Map(sessions.map((session) => [session.id, session]));
  const scheduled = await notifications.getAllScheduledNotificationsAsync();
  const existing = new Map();
  for (const item of scheduled) {
    const data = item.content?.data;
    if (data?.kind !== 'planner-session-reminder' || data.ownerUid !== ownerUid) continue;
    const session = active.get(data.sessionId);
    if (!session?.remind || session.done || existing.has(data.sessionId)) {
      await notifications.cancelScheduledNotificationAsync(item.identifier);
    } else {
      existing.set(data.sessionId, item);
    }
  }
  for (const session of sessions) {
    if (!session.remind || session.done) continue;
    const start = sessionStart(session);
    if (!start || start.getTime() <= Date.now()) continue;
    const item = existing.get(session.id);
    // Refresh changed times/titles, but preserve an already accurate schedule.
    const expected = new Date(Math.max(Date.now() + 1000, start.getTime() - 10 * 60 * 1000));
    const scheduledDate = item?.trigger?.date ? new Date(item.trigger.date) : null;
    if (!item || !scheduledDate || Math.abs(scheduledDate.getTime() - expected.getTime()) > 60_000 ||
        item.content?.title !== `Upcoming study session: ${session.title}`) {
      await schedulePlannerReminder({ ...session, ownerUid });
    }
  }
}

export async function getScheduledReminders(ownerUid) {
  if (Platform.OS === 'web') return [];
  const notifications = await getNotifications();
  const scheduled = await notifications.getAllScheduledNotificationsAsync();
  return scheduled
    .filter((item) => {
      const data = item.content?.data;
      return ['daily-study-reminder', 'planner-session-reminder'].includes(data?.kind) &&
        (!ownerUid || !data.ownerUid || data.ownerUid === ownerUid);
    })
    .map((item) => ({
      id: item.identifier,
      title: item.content?.title ?? 'Study reminder',
      body: item.content?.body ?? '',
      kind: item.content?.data?.kind,
      date: item.trigger?.date ? new Date(item.trigger.date) : null,
      daily: item.trigger?.type === 'daily' || item.trigger?.repeats === true,
    }))
    .sort((a, b) => (a.date?.getTime() ?? Infinity) - (b.date?.getTime() ?? Infinity));
}

export async function initializeNotificationRuntime(onReminderOpened) {
  if (Platform.OS === 'web') return () => {};
  const [handler, emitter] = await Promise.all([
    import('expo-notifications/build/NotificationsHandler'),
    import('expo-notifications/build/NotificationsEmitter'),
  ]);
  handler.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  const subscription = emitter.addNotificationResponseReceivedListener((response) => {
    const data = response.notification?.request?.content?.data;
    if (data?.kind === 'daily-study-reminder' || data?.kind === 'planner-session-reminder') {
      onReminderOpened?.(data);
    }
  });
  const last = emitter.getLastNotificationResponse?.();
  if (last) {
    const data = last.notification?.request?.content?.data;
    if (data?.kind === 'daily-study-reminder' || data?.kind === 'planner-session-reminder') {
      onReminderOpened?.(data);
      emitter.clearLastNotificationResponse?.();
    }
  }
  return () => subscription.remove();
}
