import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';

import { getFirebaseFirestore } from './client';
import { isMissingIndexError, listAllOwned, mapDocs } from './firestoreUtils';

const QUIZ_ATTEMPTS = 'quizAttempts';
const PAGE_SIZE = 50;
let orderedQueryUnavailable = false;

export function makeQuizAttemptId() {
  return `attempt_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export async function createQuizAttempt(attempt) {
  const db = getFirebaseFirestore();
  const payload = {
    attemptId: attempt.attemptId,
    ownerUid: attempt.ownerUid,
    quizId: attempt.quizId ?? null,
    title: attempt.title || 'AI Quiz',
    topic: attempt.topic || '',
    difficulty: attempt.difficulty || 'medium',
    score: Math.max(0, Number(attempt.score) || 0),
    total: Math.max(0, Number(attempt.total) || 0),
    answers: Array.isArray(attempt.answers) ? attempt.answers : [],
    completedAt: serverTimestamp(),
  };
  await setDoc(doc(db, QUIZ_ATTEMPTS, payload.attemptId), payload);
  return payload;
}

export async function listQuizAttempts(ownerUid) {
  if (orderedQueryUnavailable) return listAllOwned(QUIZ_ATTEMPTS, ownerUid);
  const db = getFirebaseFirestore();
  try {
    const snapshot = await getDocs(query(
      collection(db, QUIZ_ATTEMPTS),
      where('ownerUid', '==', ownerUid),
      orderBy('completedAt', 'desc'),
      limit(PAGE_SIZE),
    ));
    return mapDocs(snapshot);
  } catch (error) {
    if (!isMissingIndexError(error)) throw error;
    orderedQueryUnavailable = true;
    return listAllOwned(QUIZ_ATTEMPTS, ownerUid);
  }
}

export default { createQuizAttempt, listQuizAttempts, makeQuizAttemptId };
