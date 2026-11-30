/**
 * prompts/summary.js — prompt builders for summary generation.
 *
 * Proposal ref: §5.4 (AI summaries), §5.1/§12.4 (AI output is a study aid and
 * is labeled as AI-generated, not verified).
 *
 * Prompts live here, not inline in route handlers (INSTRUCTIONS §5). They
 * instruct the model to return strict JSON and never invent facts outside the
 * provided study content. Private study content must not be logged (proposal
 * §14).
 */

'use strict';

const STYLE_GUIDANCE = {
  concise:
    'Keep it tight: a short executive summary of 3-6 sentences and 3-5 key points.',
  comprehensive:
    'Be thorough: a fuller executive summary and 5-8 key points with more detail.',
};

/**
 * Builds the system/user prompt for a summary request.
 * @param {{content: string, title?: string, style?: 'concise'|'comprehensive'}} input
 * @returns {string}
 */
function buildSummaryPrompt({ content, title, style = 'concise' }) {
  const guidance = STYLE_GUIDANCE[style] ?? STYLE_GUIDANCE.concise;
  const heading = title ? `Study material: "${title.trim()}"` : 'Study material';

  return [
    'You are StudyGenius AI, a study assistant that turns student notes into clear revision material.',
    'Summarize the provided study content. Respond with ONLY a JSON object in this exact shape:',
    '{',
    '  "title": "a short descriptive title for the summary",',
    '  "executiveSummary": "a concise paragraph capturing the main ideas",',
    '  "keyPoints": [',
    '    { "n": 1, "title": "short point title", "body": "2-3 sentence explanation", "chips": ["optional short tags"], "formula": "optional formula or expression" }',
    '  ],',
    '  "definition": { "term": "a key term worth remembering", "body": "plain-language definition" }',
    '}',
    'Rules:',
    `- ${guidance}`,
    '- keyPoints must have at least 1 and at most 12 items; n must start at 1 and increase by 1.',
    '- "chips" and "formula" are optional fields. "definition" is optional: include it only when one term clearly deserves highlighting, otherwise omit it.',
    '- Base every statement strictly on the provided content. Do not invent facts, examples, or references that are not in it.',
    '- Output valid JSON only. No markdown fences, no commentary, no trailing text.',
    '',
    `${heading}:`,
    content.trim(),
  ].join('\n');
}

module.exports = { buildSummaryPrompt };