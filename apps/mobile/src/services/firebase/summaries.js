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
  limit,
  startAfter,
  serverTimestamp,
} from 'firebase/firestore';

import { getFirebaseFirestore } from './client';

const SUMMARIES = 'summaries';
export const SUMMARIES_PAGE_SIZE = 20;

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

async function listAllSummaries(ownerUid) {
  const db = getFirebaseFirestore();
  const snapshot = await getDocs(
    query(collection(db, SUMMARIES), where('ownerUid', '==', ownerUid)),
  );
  const summaries = mapDocs(snapshot).sort(
    (left, right) => timestampMillis(right.createdAt) - timestampMillis(left.createdAt),
  );
  return { summaries, cursor: null };
}

export async function createSummary({ summaryId, ownerUid, title, summary }) {
  const db = getFirebaseFirestore();
  const payload = {
    summaryId,
    ownerUid,
    title,
    summaryData: summary,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  await setDoc(doc(db, SUMMARIES, summaryId), payload);
  return payload;
}

export async function listSummaries(ownerUid, opts = {}) {
  if (orderedQueryUnavailable) {
    return listAllSummaries(ownerUid);
  }

  const { pageSize = SUMMARIES_PAGE_SIZE, cursor = null } = opts;
  const db = getFirebaseFirestore();

  const constraints = [
    where('ownerUid', '==', ownerUid),
    orderBy('createdAt', 'desc'),
    limit(pageSize),
  ];
  if (cursor) {
    constraints.push(startAfter(cursor));
  }

  try {
    const snapshot = await getDocs(query(collection(db, SUMMARIES), ...constraints));
    const summaries = mapDocs(snapshot);
    const last = snapshot.docs[snapshot.docs.length - 1] ?? null;
    const nextCursor = snapshot.docs.length === pageSize ? last : null;

    return { summaries, cursor: nextCursor };
  } catch (error) {
    if (!isMissingIndexError(error)) {
      throw error;
    }
    orderedQueryUnavailable = true;
    return listAllSummaries(ownerUid);
  }
}

export async function getSummary(summaryId, ownerUid) {
  const db = getFirebaseFirestore();
  const snapshot = await getDoc(doc(db, SUMMARIES, summaryId));
  if (!snapshot.exists()) {
    return null;
  }
  const data = snapshot.data();
  if (data.ownerUid !== ownerUid) {
    return null;
  }
  return { id: snapshot.id, ...data };
}

export async function deleteSummary(summaryId) {
  const db = getFirebaseFirestore();
  await deleteDoc(doc(db, SUMMARIES, summaryId));
}

export default { createSummary, listSummaries, getSummary, deleteSummary, SUMMARIES_PAGE_SIZE };
