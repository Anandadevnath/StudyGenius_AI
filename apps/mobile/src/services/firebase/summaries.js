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

  const snapshot = await getDocs(query(collection(db, SUMMARIES), ...constraints));
  const summaries = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
  const last = snapshot.docs[snapshot.docs.length - 1] ?? null;
  const nextCursor = snapshot.docs.length === pageSize ? last : null;

  return { summaries, cursor: nextCursor };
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
