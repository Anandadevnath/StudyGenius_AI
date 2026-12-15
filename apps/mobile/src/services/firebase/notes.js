import {
  doc,
  setDoc,
  getDoc,
  deleteDoc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';

import { getFirebaseFirestore } from './client';
import { listOwnedNewestFirst } from './firestoreUtils';

const NOTES = 'notes';
export const NOTES_PAGE_SIZE = 20;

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

export async function listNotes(ownerUid, { pageSize = NOTES_PAGE_SIZE, cursor = null } = {}) {
  const { docs, cursor: next } = await listOwnedNewestFirst(NOTES, ownerUid, { pageSize, cursor });
  return { notes: docs, cursor: next };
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
