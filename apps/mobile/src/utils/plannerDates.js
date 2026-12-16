import { pad2 } from './format';

export function formatDateKey(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function todayKey() {
  return formatDateKey(new Date());
}

export function isValidDateKey(key) {
  if (typeof key !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function parseDateKey(key) {
  if (!isValidDateKey(key)) return null;
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function addDaysToKey(key, days) {
  const date = parseDateKey(key);
  if (!date) return key;
  date.setDate(date.getDate() + days);
  return formatDateKey(date);
}

export function formatDateLong(key) {
  const date = parseDateKey(key);
  if (!date) return key;
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateShort(key) {
  const date = parseDateKey(key);
  if (!date) return key;
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatTime12(hhmm) {
  if (!hhmm) return '';
  const [rawHours, rawMinutes] = String(hhmm).split(':');
  const hours = Number(rawHours);
  const minutes = Number(rawMinutes);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return hhmm;
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const h12 = ((hours + 11) % 12) + 1;
  return `${h12}:${pad2(minutes)} ${ampm}`;
}

export function formatTimeRange(startTime, endTime) {
  if (!startTime || !endTime) return '';
  return `${formatTime12(startTime)} – ${formatTime12(endTime)}`;
}

export function parseTimeInput(value, period = 'AM') {
  const raw = String(value ?? '').trim();
  if (!raw) return { error: 'Time is required.' };
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw);
  if (!match) return { error: 'Use a 12-hour time like 9:30.' };

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 1 || hours > 12) return { error: 'Hour must be between 1 and 12.' };
  if (minutes > 59) return { error: 'Minutes must be between 00 and 59.' };

  const normalizedPeriod = String(period).toUpperCase() === 'PM' ? 'PM' : 'AM';
  let hours24 = hours % 12;
  if (normalizedPeriod === 'PM') hours24 += 12;

  return {
    value: `${pad2(hours24)}:${pad2(minutes)}`,
    period: normalizedPeriod,
  };
}

export function validateTimeRange({ start, startPeriod, end, endPeriod }) {
  const startResult = parseTimeInput(start, startPeriod);
  const endResult = parseTimeInput(end, endPeriod);
  const errors = {
    start: startResult.error ?? null,
    end: endResult.error ?? null,
  };

  if (!errors.start && !errors.end && endResult.value <= startResult.value) {
    errors.end = 'End time must be after the start time.';
  }

  return {
    errors,
    startTime: startResult.value ?? '',
    endTime: endResult.value ?? '',
    isValid: !errors.start && !errors.end,
  };
}

export function validateDateKey(key, today = todayKey()) {
  const value = String(key ?? '').trim();
  if (!value) return 'Date is required.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return 'Use the YYYY-MM-DD format, e.g. 2026-12-03.';
  }
  if (!isValidDateKey(value)) {
    return "That date doesn't exist. Check the month and day.";
  }
  if (value < today) {
    const todayLabel = formatDateLong(today);
    const currentYear = today.slice(0, 4);
    if (value.slice(0, 4) !== currentYear) {
      return `That date is in the past — it's ${currentYear} now. Pick ${todayLabel} or later.`;
    }
    return `That date is in the past. Today is ${todayLabel}.`;
  }
  return null;
}

export function validateSessionDraft({
  title,
  date,
  start,
  startPeriod = 'AM',
  end,
  endPeriod = 'AM',
  today = todayKey(),
}) {
  const errors = {};

  if (!String(title ?? '').trim()) {
    errors.title = 'Session title is required.';
  }

  const dateError = validateDateKey(date, today);
  if (dateError) errors.date = dateError;

  const time = validateTimeRange({ start, startPeriod, end, endPeriod });
  if (time.errors.start) errors.start = time.errors.start;
  if (time.errors.end) errors.end = time.errors.end;

  return {
    errors,
    isValid: Object.keys(errors).length === 0,
    date: String(date ?? '').trim(),
    startTime: time.startTime,
    endTime: time.endTime,
  };
}

export function sessionDurationMinutes(startTime, endTime) {
  if (!startTime || !endTime) return 0;
  const [startHour, startMinute] = String(startTime).split(':').map(Number);
  const [endHour, endMinute] = String(endTime).split(':').map(Number);
  if ([startHour, startMinute, endHour, endMinute].some((n) => !Number.isInteger(n))) {
    return 0;
  }
  const diff = endHour * 60 + endMinute - (startHour * 60 + startMinute);
  return diff > 0 ? diff : 0;
}

export function formatDuration(minutes) {
  if (!minutes || minutes <= 0) return '0m';
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours && mins) return `${hours}h ${mins}m`;
  if (hours) return `${hours}h`;
  return `${mins}m`;
}

export function getWeekDays(anchorKey) {
  const anchor = parseDateKey(anchorKey) ?? new Date();
  const dayIndex = anchor.getDay();
  const mondayOffset = dayIndex === 0 ? -6 : 1 - dayIndex;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + mondayOffset);

  const days = [];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  for (let i = 0; i < 7; i += 1) {
    const day = new Date(monday);
    day.setDate(monday.getDate() + i);
    const key = formatDateKey(day);
    days.push({
      key,
      day: dayNames[day.getDay()],
      date: day.getDate(),
      active: key === anchorKey,
    });
  }
  return days;
}
