import { collection, getDocs, query, where } from 'firebase/firestore';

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

export default { isMissingIndexError, mapDocs, sortByCreatedAtDesc, listAllOwned };
