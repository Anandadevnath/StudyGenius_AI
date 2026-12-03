'use strict';

const z = require('zod');

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isCalendarDate(value) {
  if (!ISO_DATE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

const dateSchema = z.string().refine(isCalendarDate, 'Use a valid YYYY-MM-DD date.');

const studyPlanRequestSchema = z.object({
  topics: z.array(z.string().trim().min(1).max(100)).min(1).max(12),
  startDate: dateSchema,
  examDate: dateSchema,
  availableMinutesPerDay: z.number().int().min(15).max(480),
}).refine((value) => value.examDate >= value.startDate, {
  message: 'Exam date must be on or after the plan start date.',
  path: ['examDate'],
}).refine((value) => {
  const days = (Date.parse(`${value.examDate}T00:00:00Z`) - Date.parse(`${value.startDate}T00:00:00Z`)) / 86_400_000;
  return days <= 180;
}, {
  message: 'Choose an exam date within the next 180 days.',
  path: ['examDate'],
});

const studyPlanSessionSchema = z.object({
  date: dateSchema,
  title: z.string().trim().min(1).max(120),
  topic: z.string().trim().min(1).max(100),
  durationMinutes: z.number().int().min(15).max(180),
});

const studyPlanResponseSchema = z.object({
  sessions: z.array(studyPlanSessionSchema).min(1).max(30),
});

module.exports = { studyPlanRequestSchema, studyPlanResponseSchema, isCalendarDate };
