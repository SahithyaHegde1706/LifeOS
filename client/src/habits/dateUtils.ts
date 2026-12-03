export function dateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function shiftDate(value: string, days: number): string {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + days);
  return dateString(date);
}

export function weekdayOf(value: string): number {
  return new Date(`${value}T12:00:00`).getDay();
}

export function weekStart(value: string): string {
  return shiftDate(value, -((weekdayOf(value) + 6) % 7));
}
