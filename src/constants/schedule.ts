export type WeekdayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface SampleWeekDay {
  index: WeekdayIndex;
  isoDate: string;
  weekday: string;
  shortWeekday: string;
  dayNumber: number;
  displayDate: string; // e.g. "Friday 15 Jan"
  fullDate: string; // e.g. "Friday 15 January 2027"
}

export const WEEKDAY_NAMES: Record<WeekdayIndex, string> = {
  0: 'Monday',
  1: 'Tuesday',
  2: 'Wednesday',
  3: 'Thursday',
  4: 'Friday',
  5: 'Saturday',
  6: 'Sunday',
};

export const WEEKDAY_OPTIONS: Array<{ index: WeekdayIndex; label: string }> = [
  { index: 0, label: 'Monday' },
  { index: 1, label: 'Tuesday' },
  { index: 2, label: 'Wednesday' },
  { index: 3, label: 'Thursday' },
  { index: 4, label: 'Friday' },
  { index: 5, label: 'Saturday' },
  { index: 6, label: 'Sunday' },
];

export const SAMPLE_WEEK_DAYS: SampleWeekDay[] = [
  {
    index: 0,
    isoDate: '2027-01-11',
    weekday: 'Monday',
    shortWeekday: 'Mon',
    dayNumber: 11,
    displayDate: 'Monday 11 Jan',
    fullDate: 'Monday 11 January 2027',
  },
  {
    index: 1,
    isoDate: '2027-01-12',
    weekday: 'Tuesday',
    shortWeekday: 'Tue',
    dayNumber: 12,
    displayDate: 'Tuesday 12 Jan',
    fullDate: 'Tuesday 12 January 2027',
  },
  {
    index: 2,
    isoDate: '2027-01-13',
    weekday: 'Wednesday',
    shortWeekday: 'Wed',
    dayNumber: 13,
    displayDate: 'Wednesday 13 Jan',
    fullDate: 'Wednesday 13 January 2027',
  },
  {
    index: 3,
    isoDate: '2027-01-14',
    weekday: 'Thursday',
    shortWeekday: 'Thu',
    dayNumber: 14,
    displayDate: 'Thursday 14 Jan',
    fullDate: 'Thursday 14 January 2027',
  },
  {
    index: 4,
    isoDate: '2027-01-15',
    weekday: 'Friday',
    shortWeekday: 'Fri',
    dayNumber: 15,
    displayDate: 'Friday 15 Jan',
    fullDate: 'Friday 15 January 2027',
  },
  {
    index: 5,
    isoDate: '2027-01-16',
    weekday: 'Saturday',
    shortWeekday: 'Sat',
    dayNumber: 16,
    displayDate: 'Saturday 16 Jan',
    fullDate: 'Saturday 16 January 2027',
  },
  {
    index: 6,
    isoDate: '2027-01-17',
    weekday: 'Sunday',
    shortWeekday: 'Sun',
    dayNumber: 17,
    displayDate: 'Sunday 17 Jan',
    fullDate: 'Sunday 17 January 2027',
  },
];

export const SAMPLE_WEEK_LABEL = 'Sample week · Mon 11 – Sun 17 Jan 2027';

/** Chat stays pinned to Friday 15 January 2027 regardless of browsing in Today. */
export const CHAT_CURRENT_DAY_INDEX: WeekdayIndex = 4;
export const CHAT_CURRENT_DAY: SampleWeekDay = SAMPLE_WEEK_DAYS[CHAT_CURRENT_DAY_INDEX];

/**
 * Formats 24h "HH:MM" time strings into concise 12h labels ("9 pm", "5:30 pm").
 * Returns free-form text trimmed and untouched if it is not HH:MM.
 */
export function formatTimeLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  if (!match) return trimmed;
  const hour24 = Number(match[1]);
  const mins = Number(match[2]);
  const period = hour24 >= 12 ? 'pm' : 'am';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  if (mins === 0) return `${hour12} ${period}`;
  return `${hour12}:${String(mins).padStart(2, '0')} ${period}`;
}

export function formatShiftTimePhrase(startTime: string, endTime: string): string {
  const start = formatTimeLabel(startTime);
  const end = formatTimeLabel(endTime);
  if (start && end) return `${start}–${end}`;
  if (!start && end) return `until ${end}`;
  if (start && !end) return `from ${start}`;
  return 'hours not set';
}

export function formatShiftSummary(shift: {
  dayOfWeek: WeekdayIndex | null;
  startTime: string;
  endTime: string;
}): string {
  const day =
    shift.dayOfWeek !== null ? `${WEEKDAY_NAMES[shift.dayOfWeek]}s` : 'Day not set';
  const time = formatShiftTimePhrase(shift.startTime, shift.endTime);
  return `${day} · ${time}`;
}

export function formatShiftTodayDetail(shift: {
  startTime: string;
  endTime: string;
}): string {
  const start = formatTimeLabel(shift.startTime);
  const end = formatTimeLabel(shift.endTime);
  if (start && end) return `${start}–${end}`;
  if (!start && end) return `Until ${end} · start time not set`;
  if (start && !end) return `From ${start} · end time not set`;
  return 'Time not set';
}
