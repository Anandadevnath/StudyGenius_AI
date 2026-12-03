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
  updateDoc,
} from 'firebase/firestore';

import { getFirebaseFirestore } from './client';
import { isMissingIndexError, listAllOwned, mapDocs } from './firestoreUtils';

const NOTES = 'notes';
export const NOTES_PAGE_SIZE = 20;

// Set when Firestore reports a missing composite index so we stop retrying the
// ordered query on every load. The fallback still returns every note.
let orderedQueryUnavailable = false;

/** Fallback for projects that have not deployed the composite index yet. */
async function listAllNotes(ownerUid) {
  return { notes: await listAllOwned(NOTES, ownerUid), cursor: null };
}

export async function createNote({
  noteId,
  ownerUid,
  title,
  storagePath,
  fileType,
  size,
  downloadUrl,
}) {
  const db = getFirebaseFirestore();
  const payload = {
    noteId,
    ownerUid,
    title,
    filePath: storagePath,
    fileType,
    size: size ?? null,
    downloadUrl: downloadUrl ?? null,
    status: 'ready',
    createdAt: serverTimestamp(),
  };
  await setDoc(doc(db, NOTES, noteId), payload);
  return payload;
}

export async function listNotes(ownerUid, opts = {}) {
  if (orderedQueryUnavailable) {
    return listAllNotes(ownerUid);
  }

  const { pageSize = NOTES_PAGE_SIZE, cursor = null } = opts;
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
    const snapshot = await getDocs(query(collection(db, NOTES), ...constraints));
    const last = snapshot.docs[snapshot.docs.length - 1] ?? null;

    return {
      notes: mapDocs(snapshot),
      cursor: snapshot.docs.length === pageSize ? last : null,
    };
  } catch (error) {
    if (!isMissingIndexError(error)) {
      throw error;
    }
    orderedQueryUnavailable = true;
    return listAllNotes(ownerUid);
  }
}

export async function getNote(noteId, ownerUid) {
  const db = getFirebaseFirestore();
  const snapshot = await getDoc(doc(db, NOTES, noteId));
  if (!snapshot.exists()) {
    return null;
  }
  const data = snapshot.data();
  if (data.ownerUid !== ownerUid) {
    return null;
  }
  return { id: snapshot.id, ...data };
}

export async function deleteNote(noteId) {
  const db = getFirebaseFirestore();
  await deleteDoc(doc(db, NOTES, noteId));
}

export async function updateNote({ noteId, ownerUid, title }) {
  const db = getFirebaseFirestore();
  const snapshot = await getDoc(doc(db, NOTES, noteId));
  if (!snapshot.exists() || snapshot.data().ownerUid !== ownerUid) {
    throw new Error('Note not found or access denied.');
  }
  const payload = { title, updatedAt: serverTimestamp() };
  await updateDoc(doc(db, NOTES, noteId), payload);
  return payload;
}

export default { createNote, listNotes, getNote, deleteNote, updateNote, NOTES_PAGE_SIZE };
