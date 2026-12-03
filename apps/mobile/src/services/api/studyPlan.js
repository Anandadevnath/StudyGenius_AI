import { apiRequest } from './client';

const MAX_TOPICS = 12;

export function validateStudyPlanResponse(plan, { topics, startDate, examDate, availableMinutesPerDay }) {
  if (!plan || !Array.isArray(plan.sessions) || plan.sessions.length < 1 || plan.sessions.length > 30) {
    throw new Error('The AI service returned an invalid study plan. Please try again.');
  }
  const allowedTopics = new Set(topics);
  const totals = new Map();
  const covered = new Set();
  for (const session of plan.sessions) {
    if (
      !session ||
      typeof session.title !== 'string' ||
      typeof session.topic !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(session.date) ||
      !Number.isInteger(session.durationMinutes) ||
      session.durationMinutes < 15 ||
      session.durationMinutes > 180 ||
      session.date < startDate ||
      session.date > examDate ||
      !allowedTopics.has(session.topic)
    ) {
      throw new Error('The AI service returned a session outside your dates or topics. Please try again.');
    }
    const total = (totals.get(session.date) || 0) + session.durationMinutes;
    if (total > availableMinutesPerDay) {
      throw new Error('The AI service returned more study time than you have available in one day. Please try again.');
    }
    totals.set(session.date, total);
    covered.add(session.topic);
  }
  if (topics.some((topic) => !covered.has(topic))) {
    throw new Error('The AI plan missed one or more topics. Please try again.');
  }
  return plan;
}

export async function generateStudyPlan({ topics, startDate, examDate, availableMinutesPerDay }) {
  const normalizedTopics = topics.map((topic) => topic.trim()).filter(Boolean);
  if (normalizedTopics.length < 1 || normalizedTopics.length > MAX_TOPICS) {
    throw new Error(`Enter between 1 and ${MAX_TOPICS} topics.`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(examDate) || examDate < startDate) {
    throw new Error('Enter a valid exam date on or after today.');
  }
  if (!Number.isInteger(availableMinutesPerDay) || availableMinutesPerDay < 15 || availableMinutesPerDay > 480) {
    throw new Error('Available daily study time must be between 15 and 480 minutes.');
  }

  const result = await apiRequest({
    path: '/api/ai/plan',
    method: 'POST',
    body: { topics: normalizedTopics, startDate, examDate, availableMinutesPerDay },
  });
  return validateStudyPlanResponse(result?.plan, {
    topics: normalizedTopics,
    startDate,
    examDate,
    availableMinutesPerDay,
  });
}

export default { generateStudyPlan, validateStudyPlanResponse };
