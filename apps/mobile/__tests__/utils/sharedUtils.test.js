import { renderHook } from '@testing-library/react-native';

import { useAutoDismiss } from '../../src/hooks/useAutoDismiss';
import { toDate, toTimestampMillis } from '../../src/utils/datetime';
import { formatBytes, pluralize } from '../../src/utils/format';

describe('formatBytes', () => {
  it('formats bytes using binary units', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(10 * 1024 * 1024)).toBe('10 MB');
  });
});

describe('pluralize', () => {
  it('uses the singular form only for a count of one', () => {
    expect(pluralize(1, 'note')).toBe('1 note');
    expect(pluralize(9, 'note')).toBe('9 notes');
    expect(pluralize(0, 'Day')).toBe('0 Days');
  });

  it('accepts an irregular plural', () => {
    expect(pluralize(2, 'quiz', 'quizzes')).toBe('2 quizzes');
  });
});

describe('toTimestampMillis', () => {
  it('converts Firestore timestamps, Dates, strings, and numbers', () => {
    expect(toTimestampMillis(null)).toBe(0);
    expect(toTimestampMillis({ toMillis: () => 1234 })).toBe(1234);
    expect(toTimestampMillis({ toDate: () => new Date(2000) })).toBe(2000);
    expect(toTimestampMillis({ seconds: 2 })).toBe(2000);
    expect(toTimestampMillis(1234)).toBe(1234);
    expect(toTimestampMillis('2026-01-02T03:04:05.000Z')).toBe(Date.UTC(2026, 0, 2, 3, 4, 5));
  });

  it('returns 0 for missing or invalid values', () => {
    expect(toTimestampMillis(undefined)).toBe(0);
    expect(toTimestampMillis('not-a-date')).toBe(0);
  });
});

describe('toDate', () => {
  it('returns a Date for valid input and null otherwise', () => {
    expect(toDate('2026-01-02T03:04:05.000Z')).toEqual(new Date('2026-01-02T03:04:05.000Z'));
    expect(toDate(null)).toBeNull();
    expect(toDate('not-a-date')).toBeNull();
  });
});

describe('useAutoDismiss', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('dismisses after the delay while the value is set', () => {
    const onDismiss = jest.fn();
    renderHook(() => useAutoDismiss('error', onDismiss, 1000));

    jest.advanceTimersByTime(999);
    expect(onDismiss).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('does nothing when the value is empty', () => {
    const onDismiss = jest.fn();
    renderHook(() => useAutoDismiss(null, onDismiss, 1000));

    jest.advanceTimersByTime(1000);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('restarts the timer when the value changes', () => {
    const onDismiss = jest.fn();
    const { rerender } = renderHook(({ value }) => useAutoDismiss(value, onDismiss, 1000), {
      initialProps: { value: 'first' },
    });

    jest.advanceTimersByTime(600);
    rerender({ value: 'second' });
    jest.advanceTimersByTime(600);
    expect(onDismiss).not.toHaveBeenCalled();

    jest.advanceTimersByTime(400);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
