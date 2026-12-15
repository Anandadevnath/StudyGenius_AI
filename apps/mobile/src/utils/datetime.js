/**
 * Converts Firestore timestamps, Date objects, ISO strings, or epoch numbers
 * into milliseconds. Returns 0 when the value cannot be parsed.
 */
export function toTimestampMillis(value) {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.toDate === 'function') return value.toDate().getTime();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  if (typeof value === 'number') return value;
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

/** Converts a timestamp-like value into a Date, or null when invalid. */
export function toDate(value) {
  const millis = toTimestampMillis(value);
  return millis ? new Date(millis) : null;
}

/** "Just now", "5 mins ago", "3 hrs ago", "2 days ago", then a short date. */
export function relativeTime(value) {
  const d = toDate(value);
  if (!d) return 'Just now';
  const diffMs = Date.now() - d.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hours = Math.floor(diffMs / 3600000);
  if (hours < 24) return `${hours} hr${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(diffMs / 86400000);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export default { toTimestampMillis, toDate, relativeTime };
