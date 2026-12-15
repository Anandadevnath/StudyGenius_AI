const SIZE_UNITS = ['B', 'KB', 'MB', 'GB'];

export function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes ?? 0} B`;
  const exponent = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / 1024 ** exponent;
  return `${parseFloat(value.toFixed(2))} ${SIZE_UNITS[exponent] ?? 'B'}`;
}

export function pluralize(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function pad2(value) {
  return String(value).padStart(2, '0');
}

export default { formatBytes, pluralize, pad2 };
