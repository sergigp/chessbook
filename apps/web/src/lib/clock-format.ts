/** `1:37`, `10:00`, `1:02:03`, `0:09.5` under ten seconds */
export function formatClock(seconds: number): string {
  const tenths = Math.floor(seconds * 10);
  if (seconds < 10) return `0:0${(tenths / 10).toFixed(1)}`;
  const whole = Math.floor(seconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60;
  const rest = pad(whole % 60);
  return hours > 0 ? `${hours}:${pad(minutes)}:${rest}` : `${minutes}:${rest}`;
}

/** `2s`, `22s`, `1m 05s` */
export function formatSpent(seconds: number): string {
  const whole = Math.round(seconds);
  return whole < 60 ? `${whole}s` : `${Math.floor(whole / 60)}m ${pad(whole % 60)}s`;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}
