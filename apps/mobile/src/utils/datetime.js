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

export default { toTimestampMillis, toDate };
