/**
 * services/api/summary.js — AI summary endpoint client.
 *
 * Proposal ref: §5.4, §7, §8.
 */

import { apiRequest } from './client';

/**
 * Generates a summary via the backend.
 * @param {{content: string, title?: string, style?: 'concise'|'comprehensive'}} input
 * @returns {Promise<object>} validated summary object
 */
export async function generateSummary({ content, title, style }) {
  const data = await apiRequest({
    path: '/api/ai/summary',
    method: 'POST',
    body: { content, title, style },
  });
  return data.summary;
}

export default { generateSummary };