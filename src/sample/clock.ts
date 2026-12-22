import { WEEKDAY_NAMES, formatTimeLabel, type WeekdayIndex } from '../constants/schedule';

/**
 * Sample times are plain local strings such as "2027-01-20T20:55". They never read the
 * phone's clock or time zone, so the sample behaves the same everywhere.
 */
export type SampleTime = string;

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function isSampleDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function isSampleClock(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function isSampleTime(value: unknown): value is SampleTime {
  return (
    typeof value === 'string' &&
    value.length === 16 &&
    value[10] === 'T' &&
    isSampleDate(value.slice(0, 10)) &&
    isSampleClock(value.slice(11))
  );
}

export function dateOf(time: SampleTime): string {
  return time.slice(0, 10);
}

export function clockOf(time: SampleTime): string {
  return time.slice(11);
}

export function addHours(time: SampleTime, hours: number): SampleTime {
  const ms = new Date(`${time}:00Z`).getTime() + hours * 3_600_000;
  return new Date(ms).toISOString().slice(0, 16);
}

function weekdayOf(date: string): string {
  const sundayFirst = new Date(`${date}T00:00:00Z`).getUTCDay();
  return WEEKDAY_NAMES[((sundayFirst + 6) % 7) as WeekdayIndex];
}

/** "Wednesday 20 January 2027" */
export function formatFullDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return `${weekdayOf(date)} ${day} ${MONTHS[month - 1]} ${year}`;
}

/** "Wednesday 20 January" */
export function formatLongDate(date: string): string {
  return formatFullDate(date).replace(/ \d{4}$/, '');
}

/** "Wednesday 20 Jan" */
export function formatDate(date: string): string {
  const [, month, day] = date.split('-').map(Number);
  return `${weekdayOf(date)} ${day} ${MONTHS[month - 1].slice(0, 3)}`;
}

/** "Wed 20 Jan" */
export function formatShortDate(date: string): string {
  const [, month, day] = date.split('-').map(Number);
  return `${weekdayOf(date).slice(0, 3)} ${day} ${MONTHS[month - 1].slice(0, 3)}`;
}

/** "Wed 20 Jan, 8:55 pm" */
export function formatStamp(time: SampleTime): string {
  return `${formatShortDate(dateOf(time))}, ${formatTimeLabel(clockOf(time))}`;
}

/** Quiet hours may cross midnight. The start is included and the end isn't. */
export function isWithinQuietHours(clock: string, from: string, until: string): boolean {
  if (!isSampleClock(from) || !isSampleClock(until) || from === until) return false;
  return from < until ? clock >= from && clock < until : clock >= from || clock < until;
}
