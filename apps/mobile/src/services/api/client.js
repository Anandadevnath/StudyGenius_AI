/**
 * services/api/client.js — HTTP client for the secure AI backend.
 *
 * Proposal ref: §7, §8, §14. Reads base URL from EXPO_PUBLIC_API_BASE_URL,
 * attaches a fresh Firebase ID token to each request. Handles timeouts,
 * 4xx/5xx responses, and network errors with user-friendly messages.
 */

import { Platform } from 'react-native';
import Constants from 'expo-constants';

import { getIdToken } from '../firebase/auth';

const DEFAULT_TIMEOUT_MS = 30000;

/**
 * Resolves the backend base URL. In Expo Go on a physical device, `localhost`
 * refers to the phone itself, so we swap `localhost`/`127.0.0.1` for the
 * Metro bundler's LAN host from `expo-constants`.
 */
export function resolveApiBaseUrl() {
  const configured = process.env.EXPO_PUBLIC_API_BASE_URL ?? '';
  if (!configured || Platform.OS === 'web') {
    return configured;
  }

  const rawHost =
    Constants.expoConfig?.hostUri ??
    Constants.expoGoConfig?.debuggerHost ??
    Constants.manifest2?.extra?.expoGo?.debuggerHost ??
    Constants.manifest?.debuggerHost ??
    null;

  const cleaned = rawHost ? String(rawHost).replace(/^[a-z]+:\/\//i, '') : '';
  const lanHost = cleaned ? cleaned.split(':')[0] : null;
  if (!lanHost || lanHost === 'localhost' || lanHost === '127.0.0.1') {
    return configured;
  }

  return configured.replace(/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i, `http://${lanHost}$2`);
}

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
  const baseUrl = resolveApiBaseUrl();
  if (!baseUrl) {
    throw new ApiError(
      'API base URL is not configured (EXPO_PUBLIC_API_BASE_URL).',
      0,
      'CONFIG_MISSING',
    );
  }

  const token = await getIdToken();
  if (!token) {
    throw new ApiError('You must be signed in to use AI features.', 401, 'NOT_AUTHENTICATED');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${baseUrl}${path}`, {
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
    throw new ApiError(
      `Network error reaching ${baseUrl}. Check your connection and try again.`,
      0,
      'NETWORK_ERROR',
    );
  } finally {
    clearTimeout(timer);
  }
}

export default { apiRequest, ApiError, resolveApiBaseUrl };
