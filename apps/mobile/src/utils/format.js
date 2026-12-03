const SIZE_UNITS = ['B', 'KB', 'MB', 'GB'];

/** Formats a byte count using binary units (1 KB = 1024 B). */
export function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes ?? 0} B`;
  const exponent = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / 1024 ** exponent;
  return `${parseFloat(value.toFixed(2))} ${SIZE_UNITS[exponent] ?? 'B'}`;
}

export default { formatBytes };
