/**
 * services/firebase/summaries.js — Firestore summaries metadata service.
 *
 * Proposal ref: §5.4 (summaries), §10 (data model), §10.3 (ownership).
 *
 * Every summary document carries `ownerUid`, matching the planned Firestore rule
 * `resource.data.ownerUid == request.auth.uid`. Reads and writes are scoped to
 * the given owner so a user can never see another user's summaries.
 */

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

/**
 * Creates or replaces a summary metadata document.
 * @param {object} params
 * @param {string} params.summaryId
 * @param {string} params.ownerUid
 * @param {string} params.title
 * @param {object} params.summary — the generated summary object from AI
 * @returns {Promise<object>} the created summary
 */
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

/**
 * Lists a user's summaries, newest first, with pagination.
 * @param {string} ownerUid
 * @param {{pageSize?: number, cursor?: object|null}} [opts]
 * @returns {Promise<{summaries: object[], cursor: object|null}>}
 */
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

/**
 * Fetches a single summary by id. Returns null if it does not exist or is not
 * owned by the caller.
 * @param {string} summaryId
 * @param {string} ownerUid
 * @returns {Promise<object|null>}
 */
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

/**
 * Deletes a summary metadata document. Firestore rules enforce ownership.
 * @param {string} summaryId
 */
export async function deleteSummary(summaryId) {
  const db = getFirebaseFirestore();
  await deleteDoc(doc(db, SUMMARIES, summaryId));
}

export default { createSummary, listSummaries, getSummary, deleteSummary, SUMMARIES_PAGE_SIZE };