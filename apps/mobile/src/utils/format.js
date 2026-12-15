const SIZE_UNITS = ['B', 'KB', 'MB', 'GB'];

/** Formats a byte count using binary units (1 KB = 1024 B). */
export function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes ?? 0} B`;
  const exponent = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / 1024 ** exponent;
  return `${parseFloat(value.toFixed(2))} ${SIZE_UNITS[exponent] ?? 'B'}`;
}

/** Nouns a count with the right form ("1 note", "3 notes"). */
export function pluralize(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** Zero-pads to two digits ("7" becomes "07"). */
export function pad2(value) {
  return String(value).padStart(2, '0');
}

export default { formatBytes, pluralize, pad2 };
