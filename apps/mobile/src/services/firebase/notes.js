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

const NOTES = 'notes';
export const NOTES_PAGE_SIZE = 20;

// Set when Firestore reports a missing composite index so we stop retrying the
// ordered query on every load. The fallback still returns every note.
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

function sortByCreatedAtDesc(notes) {
  return [...notes].sort(
    (left, right) => timestampMillis(right.createdAt) - timestampMillis(left.createdAt),
  );
}

function mapDocs(snapshot) {
  return snapshot.docs.map((document) => ({ id: document.id, ...document.data() }));
}

/** Fallback for projects that have not deployed the composite index yet. */
async function listAllNotes(ownerUid) {
  const db = getFirebaseFirestore();
  const snapshot = await getDocs(query(collection(db, NOTES), where('ownerUid', '==', ownerUid)));
  return { notes: sortByCreatedAtDesc(mapDocs(snapshot)), cursor: null };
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
    const notes = mapDocs(snapshot);
    const last = snapshot.docs[snapshot.docs.length - 1] ?? null;
    const nextCursor = snapshot.docs.length === pageSize ? last : null;

    return { notes, cursor: nextCursor };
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
