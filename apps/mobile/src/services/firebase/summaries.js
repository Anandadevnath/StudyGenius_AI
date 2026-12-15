import {
  doc,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';

import { getFirebaseFirestore } from './client';
import { listOwnedNewestFirst } from './firestoreUtils';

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

export async function listSummaries(
  ownerUid,
  { pageSize = SUMMARIES_PAGE_SIZE, cursor = null } = {},
) {
  const { docs, cursor: next } = await listOwnedNewestFirst(SUMMARIES, ownerUid, { pageSize, cursor });
  return { summaries: docs, cursor: next };
}

export async function deleteSummary(summaryId) {
  const db = getFirebaseFirestore();
  await deleteDoc(doc(db, SUMMARIES, summaryId));
}

export default { createSummary, listSummaries, deleteSummary, SUMMARIES_PAGE_SIZE };
