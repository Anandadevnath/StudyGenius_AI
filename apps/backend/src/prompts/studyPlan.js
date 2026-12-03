'use strict';

function buildStudyPlanPrompt({ topics, startDate, examDate, availableMinutesPerDay }) {
  return [
    'You are a practical study-planning assistant. Create an editable revision schedule using only the supplied topics and constraints.',
    'Return ONLY valid JSON in this exact shape: {"sessions":[{"date":"YYYY-MM-DD","title":"...","topic":"...","durationMinutes":45}]}.',
    `Plan window: ${startDate} through ${examDate}, inclusive.`,
    `Available study time per day: at most ${availableMinutesPerDay} minutes.`,
    `Topics to cover: ${JSON.stringify(topics)}.`,
    'Rules:',
    '- Schedule only dates inside the plan window and spread sessions across the available days.',
    '- Keep every session between 15 minutes and the available daily limit, and no longer than 180 minutes.',
    '- Cover every topic at least once; split difficult topics into more than one session when there is enough time.',
    '- Use short, specific session titles and preserve each topic label exactly.',
    '- Return between 1 and 30 sessions, in chronological order. Do not invent additional topics.',
    '- Return JSON only. No markdown, commentary, explanations, or extra keys.',
  ].join('\n');
}

module.exports = { buildStudyPlanPrompt };
