const UNITS = ["B", "KB", "MB", "GB", "TB"];

/** Bytes as text in 1024 steps: "812 GB", "140 MB", one decimal under 10. */
export function formatBytes(n: number): string {
  let value = n;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  const text = value < 10 && unit > 0 ? value.toFixed(1) : String(Math.round(value));
  return `${text} ${UNITS[unit]}`;
}
