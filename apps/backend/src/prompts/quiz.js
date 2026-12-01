'use strict';

const DIFFICULTY_GUIDANCE = {
  easy: 'Ask straightforward recall questions that map directly to facts in the content.',
  medium: 'Ask questions that require understanding and application of the concepts.',
  hard: 'Ask challenging questions that require synthesis, analysis, and connecting ideas.',
};

function buildQuizPrompt({ topic, content, difficulty = 'medium', count = 5 }) {
  const guidance = DIFFICULTY_GUIDANCE[difficulty] ?? DIFFICULTY_GUIDANCE.medium;
  const heading = topic ? `Topic: "${topic.trim()}"` : 'Study material';
  const body = typeof content === 'string' ? content.trim() : '';

  const lines = [
    'You are StudyGenius AI, a study assistant that builds active-recall quizzes from student material.',
    `Create a quiz with ${count} multiple-choice questions from the provided study content.`,
    'Respond with ONLY a JSON object in this exact shape:',
    '{',
    '  "title": "a short descriptive title for the quiz",',
    '  "questions": [',
    '    {',
    '      "question": "the question text",',
    '      "options": ["option A", "option B", "option C", "option D"],',
    '      "correctIndex": 0,',
    '      "explanation": "1-2 sentence explanation of the correct answer"',
    '    }',
    '  ]',
    '}',
    'Rules:',
    `- Difficulty: ${guidance}`,
    '- Each question must have 3-6 options; correctIndex must point to the correct option (0-based).',
    '- "explanation" is required and must teach why the answer is correct.',
    '- Base every question strictly on the provided content. Do not invent facts, examples, or references that are not in it.',
    '- Output valid JSON only. No markdown fences, no commentary, no trailing text.',
    '',
    `${heading}:`,
  ];
  if (body) {
    lines.push(body);
  }
  return lines.join('\n');
}

module.exports = { buildQuizPrompt };
