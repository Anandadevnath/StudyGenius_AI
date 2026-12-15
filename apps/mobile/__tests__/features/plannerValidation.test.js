import {
  addDaysToKey,
  formatDateLong,
  formatDuration,
  isValidDateKey,
  parseTimeInput,
  sessionDurationMinutes,
  validateDateKey,
  validateSessionDraft,
  validateTimeRange,
} from '../../src/stores/plannerStore';

describe('planner validation helpers', () => {
  describe('date validation', () => {
    it('accepts a real date from today onward', () => {
      expect(isValidDateKey('2026-12-03')).toBe(true);
      expect(validateDateKey('2026-12-03', '2026-12-03')).toBeNull();
      expect(validateDateKey('2027-01-15', '2026-12-03')).toBeNull();
    });

    it('rejects a date before today and names the current year', () => {
      const message = validateDateKey('2025-12-31', '2026-12-03');
      expect(message).toContain('past');
      expect(message).toContain('2026');
    });

    it('rejects an impossible calendar date', () => {
      expect(isValidDateKey('2026-02-30')).toBe(false);
      expect(validateDateKey('2026-02-30', '2026-12-03')).toContain("doesn't exist");
    });

    it('rejects the wrong date format', () => {
      expect(validateDateKey('12/03/2026', '2026-12-03')).toContain('YYYY-MM-DD');
      expect(validateDateKey('', '2026-12-03')).toContain('required');
    });

    it('rejects an earlier date in the current year', () => {
      const message = validateDateKey('2026-12-02', '2026-12-03');
      expect(message).toContain('past');
      expect(message).toContain('Today is');
    });
  });

  describe('time parsing', () => {
    it('converts 12-hour input with AM/PM to 24-hour time', () => {
      expect(parseTimeInput('9:30', 'AM')).toEqual({ value: '09:30', period: 'AM' });
      expect(parseTimeInput('9:30', 'PM')).toEqual({ value: '21:30', period: 'PM' });
      expect(parseTimeInput('12:00', 'AM').value).toBe('00:00');
      expect(parseTimeInput('12:00', 'PM').value).toBe('12:00');
    });

    it('rejects invalid hours, minutes, and formats', () => {
      expect(parseTimeInput('13:00', 'PM').error).toContain('1 and 12');
      expect(parseTimeInput('9:60', 'AM').error).toContain('00 and 59');
      expect(parseTimeInput('9', 'AM').error).toContain('9:30');
      expect(parseTimeInput('', 'AM').error).toContain('required');
    });

    it('requires the end time to be after the start time', () => {
      const result = validateTimeRange({
        start: '10:00',
        startPeriod: 'AM',
        end: '9:00',
        endPeriod: 'AM',
      });
      expect(result.isValid).toBe(false);
      expect(result.errors.end).toContain('after');
    });

    it('accepts a valid range', () => {
      const result = validateTimeRange({
        start: '9:00',
        startPeriod: 'AM',
        end: '10:30',
        endPeriod: 'AM',
      });
      expect(result).toMatchObject({
        isValid: true,
        startTime: '09:00',
        endTime: '10:30',
      });
    });
  });

  describe('draft validation', () => {
    it('reports title, date, and time errors together', () => {
      const result = validateSessionDraft({
        title: '   ',
        date: '2025-01-01',
        start: '',
        end: '',
        today: '2026-12-03',
      });
      expect(result.isValid).toBe(false);
      expect(result.errors.title).toContain('required');
      expect(result.errors.date).toContain('past');
      expect(result.errors.start).toContain('required');
      expect(result.errors.end).toContain('required');
    });

    it('returns normalized values for a valid draft', () => {
      const result = validateSessionDraft({
        title: 'Raft Review',
        date: '2026-12-03',
        start: '9:00',
        startPeriod: 'AM',
        end: '10:30',
        endPeriod: 'AM',
        today: '2026-12-03',
      });
      expect(result.isValid).toBe(true);
      expect(result.startTime).toBe('09:00');
      expect(result.endTime).toBe('10:30');
    });
  });

  describe('duration helpers', () => {
    it('calculates and formats session duration', () => {
      expect(sessionDurationMinutes('09:00', '10:30')).toBe(90);
      expect(formatDuration(90)).toBe('1h 30m');
      expect(formatDuration(60)).toBe('1h');
      expect(formatDuration(45)).toBe('45m');
      expect(formatDuration(0)).toBe('0m');
    });
  });

  describe('date navigation', () => {
    it('adds days across month boundaries', () => {
      expect(addDaysToKey('2026-12-31', 1)).toBe('2027-01-01');
      expect(addDaysToKey('2026-03-01', -1)).toBe('2026-02-28');
    });

    it('formats a long date label', () => {
      expect(formatDateLong('2026-12-03')).toContain('December');
    });
  });
});
