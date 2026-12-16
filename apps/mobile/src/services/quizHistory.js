import { cacheQuizAttempt, getCachedQuizAttempts } from './database/cache';
import { createQuizAttempt, listQuizAttempts } from './firebase/quizAttempts';

const pendingSyncOwners = new Set();

function attemptKey(attempt) {
  return attempt.attemptId ?? attempt.id;
}

function mergeAttempts(remoteAttempts, cachedAttempts) {
  const remote = new Map(remoteAttempts.map((attempt) => [attemptKey(attempt), {
    ...attempt,
    pendingSync: false,
  }]));
  for (const attempt of cachedAttempts) {
    const id = attemptKey(attempt);
    if (attempt.pendingSync || !remote.has(id)) {
      remote.set(id, attempt);
    }
  }
  return [...remote.values()].sort((left, right) => {
    const a = new Date(left.completedAt?.toDate?.() ?? left.completedAt ?? 0).getTime();
    const b = new Date(right.completedAt?.toDate?.() ?? right.completedAt ?? 0).getTime();
    return b - a;
  }).slice(0, 50);
}

async function syncPendingAttempts(ownerUid, attempts) {
  if (pendingSyncOwners.has(ownerUid)) return;
  pendingSyncOwners.add(ownerUid);
  try {
    for (const attempt of attempts.filter((item) => item.pendingSync)) {
      try {
        await createQuizAttempt(attempt);
        await cacheQuizAttempt({ ...attempt, pendingSync: false });
      } catch (_error) {
        break;
      }
    }
  } finally {
    pendingSyncOwners.delete(ownerUid);
  }
}

export async function saveQuizAttempt({ ownerUid, ...input }) {
  if (!ownerUid) throw new Error('Sign in to save your quiz result.');
  const attempt = {
    ...input,
    ownerUid,
    completedAt: input.completedAt || new Date().toISOString(),
    pendingSync: true,
  };
  await cacheQuizAttempt(attempt);
  try {
    await createQuizAttempt(attempt);
    const saved = { ...attempt, pendingSync: false };
    await cacheQuizAttempt(saved);
    return saved;
  } catch (_error) {
    return attempt;
  }
}

export async function loadQuizAttempts(ownerUid) {
  if (!ownerUid) return [];
  const cached = await getCachedQuizAttempts(ownerUid).catch(() => []);
  try {
    const remote = await listQuizAttempts(ownerUid);
    const merged = mergeAttempts(remote, cached);
    await Promise.all(merged.map((attempt) => cacheQuizAttempt(attempt).catch(() => {})));
    syncPendingAttempts(ownerUid, merged).catch(() => {});
    return merged;
  } catch (_error) {
    return cached;
  }
}

export default { saveQuizAttempt, loadQuizAttempts };
