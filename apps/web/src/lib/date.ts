/** Today's date in the device's local time zone, as YYYY-MM-DD. */
export function todayId(d = new Date()): string {
  return d.toLocaleDateString('en-CA');
}

export function prettyDate(d = new Date()): string {
  return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}
