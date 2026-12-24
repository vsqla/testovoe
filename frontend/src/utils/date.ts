export function isoWeekday(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return wd === 0 ? 7 : wd;
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function datesInRange(from: string, to: string): string[] {
  if (!from || !to || to < from) return [];
  const result: string[] = [];
  for (let d = from; d <= to && result.length < 366; d = addDays(d, 1)) {
    result.push(d);
  }
  return result;
}
