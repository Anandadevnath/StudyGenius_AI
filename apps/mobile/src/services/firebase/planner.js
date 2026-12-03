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

const PLANNER_SESSIONS = 'planner_sessions';

let orderedQueryUnavailable = false;

function isMissingIndexError(error) {
  const message = String(error?.message ?? '');
  return (
    error?.code === 'failed-precondition' &&
    (message.includes('index') || message.includes('Index'))
  );
}

function timestampMillis(value) {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.toDate === 'function') return value.toDate().getTime();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  if (typeof value === 'number') return value;
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

function mapDocs(snapshot) {
  return snapshot.docs.map((document) => ({ id: document.id, ...document.data() }));
}

async function listAllPlannerSessions(ownerUid) {
  const db = getFirebaseFirestore();
  const snapshot = await getDocs(
    query(collection(db, PLANNER_SESSIONS), where('ownerUid', '==', ownerUid)),
  );
  return mapDocs(snapshot).sort(
    (left, right) => timestampMillis(right.createdAt) - timestampMillis(left.createdAt),
  );
}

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
    done: false,
    remind: Boolean(session.remind),
    createdAt: serverTimestamp(),
  };
  await setDoc(doc(db, PLANNER_SESSIONS, id), payload);
  return payload;
}

export async function listPlannerSessions(ownerUid) {
  if (orderedQueryUnavailable) {
    return listAllPlannerSessions(ownerUid);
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
    return listAllPlannerSessions(ownerUid);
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
