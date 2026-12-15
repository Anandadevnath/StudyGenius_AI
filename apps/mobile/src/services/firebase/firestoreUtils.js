import { collection, getDocs, limit, orderBy, query, startAfter, where } from 'firebase/firestore';

import { getFirebaseFirestore } from './client';
import { toTimestampMillis } from '../../utils/datetime';

/** True when Firestore rejects a query because its composite index is missing. */
export function isMissingIndexError(error) {
  const message = String(error?.message ?? '');
  return error?.code === 'failed-precondition' && /index/i.test(message);
}

/** Maps a Firestore snapshot to plain objects that keep the document id. */
export function mapDocs(snapshot) {
  return snapshot.docs.map((document) => ({ id: document.id, ...document.data() }));
}

/** Returns a newest-first copy without mutating the input. */
export function sortByCreatedAtDesc(items) {
  return [...items].sort(
    (left, right) => toTimestampMillis(right.createdAt) - toTimestampMillis(left.createdAt),
  );
}

/**
 * Fallback for projects without the composite index: fetches every document
 * owned by the user and orders it client-side.
 */
export async function listAllOwned(collectionName, ownerUid) {
  const db = getFirebaseFirestore();
  const snapshot = await getDocs(
    query(collection(db, collectionName), where('ownerUid', '==', ownerUid)),
  );
  return sortByCreatedAtDesc(mapDocs(snapshot));
}

// Collections whose ordered query failed for a missing index: stop retrying it.
const unindexedCollections = new Set();

/**
 * Lists the user's documents newest first. With `pageSize` it returns one page
 * plus the cursor for the next; without it, every document. Falls back to
 * listAllOwned (one page, no cursor) while the composite index is missing.
 */
export async function listOwnedNewestFirst(collectionName, ownerUid, { pageSize, cursor = null } = {}) {
  if (!unindexedCollections.has(collectionName)) {
    const constraints = [where('ownerUid', '==', ownerUid), orderBy('createdAt', 'desc')];
    if (pageSize) constraints.push(limit(pageSize));
    if (cursor) constraints.push(startAfter(cursor));
    try {
      const snapshot = await getDocs(
        query(collection(getFirebaseFirestore(), collectionName), ...constraints),
      );
      const last = snapshot.docs[snapshot.docs.length - 1] ?? null;
      return {
        docs: mapDocs(snapshot),
        cursor: pageSize && snapshot.docs.length === pageSize ? last : null,
      };
    } catch (error) {
      if (!isMissingIndexError(error)) throw error;
      unindexedCollections.add(collectionName);
    }
  }
  return { docs: await listAllOwned(collectionName, ownerUid), cursor: null };
}

export default { isMissingIndexError, mapDocs, sortByCreatedAtDesc, listAllOwned, listOwnedNewestFirst };
