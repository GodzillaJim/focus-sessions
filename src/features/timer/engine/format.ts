/** `h:mm:ss`, or `mm:ss` under an hour. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  const mmss = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  return hours > 0 ? `${hours}:${mmss}` : mmss;
}

const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

/** "25 minutes", "4 hours", "1 hour 30 minutes"; never less than a minute. */
export function lengthInWords(seconds: number): string {
  const total = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return [hours && count(hours, 'hour'), minutes && count(minutes, 'minute')]
    .filter(Boolean)
    .join(' ');
}

/** "25 minutes of focus.", for the completion screen. */
export function focusSummary(seconds: number): string {
  return seconds < 30 ? 'Under a minute of focus.' : `${lengthInWords(seconds)} of focus.`;
}
