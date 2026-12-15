import {
  doc,
  setDoc,
  getDoc,
  deleteDoc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';

import { getFirebaseFirestore } from './client';
import { listOwnedNewestFirst } from './firestoreUtils';

const PLANNER_SESSIONS = 'planner_sessions';

export function makeSessionId() {
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function createPlannerSession({ ownerUid, session }) {
  const db = getFirebaseFirestore();
  const id = session.id ?? makeSessionId();
  const payload = {
    id,
    sessionId: id,
    ownerUid,
    title: session.title || 'Untitled Session',
    subject: session.subject || '',
    topic: session.topic || '',
    date: session.date || '',
    startTime: session.startTime || '',
    endTime: session.endTime || '',
    done: Boolean(session.done),
    remind: Boolean(session.remind),
    createdAt: serverTimestamp(),
  };
  await setDoc(doc(db, PLANNER_SESSIONS, id), payload);
  return payload;
}

export async function listPlannerSessions(ownerUid) {
  return (await listOwnedNewestFirst(PLANNER_SESSIONS, ownerUid)).docs;
}

export async function updatePlannerSession({ sessionId, ownerUid, updates }) {
  const db = getFirebaseFirestore();
  const snapshot = await getDoc(doc(db, PLANNER_SESSIONS, sessionId));
  if (!snapshot.exists() || snapshot.data().ownerUid !== ownerUid) {
    throw new Error('Session not found or access denied.');
  }
  const payload = { ...updates, updatedAt: serverTimestamp() };
  await updateDoc(doc(db, PLANNER_SESSIONS, sessionId), payload);
  return payload;
}

export async function deletePlannerSession(sessionId) {
  const db = getFirebaseFirestore();
  await deleteDoc(doc(db, PLANNER_SESSIONS, sessionId));
}

export default {
  createPlannerSession,
  listPlannerSessions,
  updatePlannerSession,
  deletePlannerSession,
  PLANNER_SESSIONS,
};
