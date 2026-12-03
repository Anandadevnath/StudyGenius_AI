import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';

import { getFirebaseFirestore } from './client';
import { isMissingIndexError, listAllOwned, mapDocs } from './firestoreUtils';

const PLANNER_SESSIONS = 'planner_sessions';

let orderedQueryUnavailable = false;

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
  if (orderedQueryUnavailable) {
    return listAllOwned(PLANNER_SESSIONS, ownerUid);
  }

  const db = getFirebaseFirestore();
  try {
    const snapshot = await getDocs(
      query(
        collection(db, PLANNER_SESSIONS),
        where('ownerUid', '==', ownerUid),
        orderBy('createdAt', 'desc'),
      ),
    );
    return mapDocs(snapshot);
  } catch (error) {
    if (!isMissingIndexError(error)) {
      throw error;
    }
    orderedQueryUnavailable = true;
    return listAllOwned(PLANNER_SESSIONS, ownerUid);
  }
}

export async function getPlannerSession(sessionId, ownerUid) {
  const db = getFirebaseFirestore();
  const snapshot = await getDoc(doc(db, PLANNER_SESSIONS, sessionId));
  if (!snapshot.exists()) {
    return null;
  }
  const data = snapshot.data();
  if (data.ownerUid !== ownerUid) {
    return null;
  }
  return { id: snapshot.id, ...data };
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
  getPlannerSession,
  updatePlannerSession,
  deletePlannerSession,
  PLANNER_SESSIONS,
};
