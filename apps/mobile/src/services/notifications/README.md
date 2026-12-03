# Local reminders

`studyReminder.js` owns local notification permissions, scheduling, cleanup,
and reconciliation. It supports the profile's daily 6:00 PM reminder and
planner session reminders (scheduled 10 minutes before their start). Planner
reminders are reconciled against the signed-in user's local sessions whenever
the planner loads, and are canceled when a session is completed or removed.

The notification center lists scheduled reminders on this device. Tapping a
reminder opens the planner. These are local notifications; remote push delivery
is a separate service and is not used for these reminders.
