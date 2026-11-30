/**
 * services/api/client.js — HTTP client for the secure AI backend.
 *
 * Proposal ref: §7, §8, §14. Reads base URL from EXPO_PUBLIC_API_BASE_URL,
 * attaches a fresh Firebase ID token to each request. Handles timeouts,
 * 4xx/5xx responses, and network errors with user-friendly messages.
 */

import { getIdToken } from '../firebase/auth';

const BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? '';
const DEFAULT_TIMEOUT_MS = 30000;

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/**
 * Makes an authenticated request to the backend.
 * @param {{path: string, method?: 'GET'|'POST', body?: object, timeoutMs?: number}} options
 * @returns {Promise<any>} parsed JSON response
 */
export async function apiRequest({ path, method = 'GET', body, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  if (!BASE_URL) {
    throw new ApiError('API base URL is not configured (EXPO_PUBLIC_API_BASE_URL).', 0, 'CONFIG_MISSING');
  }

  const token = await getIdToken();
  if (!token) {
    throw new ApiError('You must be signed in to use AI features.', 401, 'NOT_AUTHENTICATED');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const message = data?.error?.message || `Request failed (${res.status}).`;
      throw new ApiError(message, res.status, data?.error?.code);
    }

    return data;
  } catch (error) {
    if (error.name === 'AbortError' || error.name === 'TimeoutError') {
      throw new ApiError('The request timed out. Please try again.', 408, 'TIMEOUT');
    }
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError('Network error. Check your connection and try again.', 0, 'NETWORK_ERROR');
  } finally {
    clearTimeout(timer);
  }
}

export default { apiRequest, ApiError };