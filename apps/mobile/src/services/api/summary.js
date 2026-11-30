/**
 * services/api/summary.js — AI summary endpoint client.
 *
 * Proposal ref: §5.4, §7, §8, §14 (validate inputs and AI response schemas on
 * both client and server).
 */

import { apiRequest } from './client';

export const SUMMARY_CONTENT_MAX = 50000;
export const SUMMARY_TITLE_MAX = 200;

/**
 * Validates summary input before sending to the backend.
 * @param {{content: string, title?: string, style?: string}} input
 * @returns {{valid: boolean, error?: string}}
 */
export function validateSummaryInput({ content, title, style }) {
  const trimmed = typeof content === 'string' ? content.trim() : '';
  if (!trimmed) {
    return { valid: false, error: 'Please enter study material to summarize.' };
  }
  if (trimmed.length > SUMMARY_CONTENT_MAX) {
    return {
      valid: false,
      error: `Study content is too long (max ${SUMMARY_CONTENT_MAX.toLocaleString()} characters).`,
    };
  }
  if (title && title.trim().length > SUMMARY_TITLE_MAX) {
    return { valid: false, error: `Title is too long (max ${SUMMARY_TITLE_MAX} characters).` };
  }
  if (style && style !== 'concise' && style !== 'comprehensive') {
    return { valid: false, error: 'Summary style must be concise or comprehensive.' };
  }
  return { valid: true };
}

/**
 * Validates the AI summary object returned by the backend before rendering.
 * @param {unknown} summary
 * @returns {object}
 */
export function validateSummaryResponse(summary) {
  if (!summary || typeof summary !== 'object') {
    throw new Error('The AI service returned an empty summary.');
  }
  if (typeof summary.title !== 'string' || !summary.title.trim()) {
    throw new Error('The AI summary was missing a title.');
  }
  if (typeof summary.executiveSummary !== 'string' || !summary.executiveSummary.trim()) {
    throw new Error('The AI summary was missing an executive summary.');
  }
  if (!Array.isArray(summary.keyPoints) || summary.keyPoints.length === 0) {
    throw new Error('The AI summary did not include any key points.');
  }
  for (const point of summary.keyPoints) {
    if (!point || typeof point.title !== 'string' || typeof point.body !== 'string') {
      throw new Error('The AI summary contained a malformed key point.');
    }
  }
  return summary;
}

/**
 * Generates a summary via the backend.
 * @param {{content: string, title?: string, style?: 'concise'|'comprehensive'}} input
 * @returns {Promise<object>} validated summary object
 */
export async function generateSummary({ content, title, style }) {
  const check = validateSummaryInput({ content, title, style });
  if (!check.valid) {
    throw new Error(check.error);
  }

  const data = await apiRequest({
    path: '/api/ai/summary',
    method: 'POST',
    body: {
      content: content.trim(),
      title: title?.trim() || undefined,
      style: style || 'concise',
    },
  });

  return validateSummaryResponse(data?.summary);
}

export default {
  generateSummary,
  validateSummaryInput,
  validateSummaryResponse,
  SUMMARY_CONTENT_MAX,
  SUMMARY_TITLE_MAX,
};
