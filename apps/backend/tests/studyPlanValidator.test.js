'use strict';

const { studyPlanRequestSchema, studyPlanResponseSchema } = require('../src/validators/studyPlan');

describe('study plan request validation', () => {
  const validInput = {
    topics: ['Cell structure', 'Genetics'],
    startDate: '2026-12-04',
    examDate: '2026-12-10',
    availableMinutesPerDay: 90,
  };

  it('accepts a valid plan request', () => {
    expect(studyPlanRequestSchema.safeParse(validInput).success).toBe(true);
  });

  it('rejects impossible dates, past windows, and excessive time ranges', () => {
    expect(studyPlanRequestSchema.safeParse({ ...validInput, examDate: '2026-02-30' }).success).toBe(false);
    expect(studyPlanRequestSchema.safeParse({ ...validInput, examDate: '2026-12-03' }).success).toBe(false);
    expect(studyPlanRequestSchema.safeParse({ ...validInput, availableMinutesPerDay: 481 }).success).toBe(false);
  });

  it('rejects malformed AI session suggestions', () => {
    const result = studyPlanResponseSchema.safeParse({
      sessions: [{ date: '2026-12-05', title: 'Review', topic: 'Genetics', durationMinutes: 0 }],
    });
    expect(result.success).toBe(false);
  });
});
