import { collection, getDocs, limit, orderBy, query, startAfter, where } from 'firebase/firestore';

import { getFirebaseFirestore } from './client';
import { toTimestampMillis } from '../../utils/datetime';

export function isMissingIndexError(error) {
  const message = String(error?.message ?? '');
  return error?.code === 'failed-precondition' && /index/i.test(message);
}

export function mapDocs(snapshot) {
  return snapshot.docs.map((document) => ({ id: document.id, ...document.data() }));
}

export function sortByCreatedAtDesc(items) {
  return [...items].sort(
    (left, right) => toTimestampMillis(right.createdAt) - toTimestampMillis(left.createdAt),
  );
}

export async function listAllOwned(collectionName, ownerUid) {
  const db = getFirebaseFirestore();
  const snapshot = await getDocs(
    query(collection(db, collectionName), where('ownerUid', '==', ownerUid)),
  );
  return sortByCreatedAtDesc(mapDocs(snapshot));
}

const unindexedCollections = new Set();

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
