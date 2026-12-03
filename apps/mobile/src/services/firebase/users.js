import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';

import { getFirebaseFirestore } from './client';

const USERS = 'users';

export async function createUserProfile({ uid, email, displayName }) {
  const db = getFirebaseFirestore();
  const payload = {
    uid,
    email: email ?? '',
    displayName: displayName ?? '',
    theme: 'light',
    createdAt: serverTimestamp(),
  };
  await setDoc(doc(db, USERS, uid), payload, { merge: true });
  return payload;
}

export async function getUserProfile(uid) {
  const db = getFirebaseFirestore();
  const snapshot = await getDoc(doc(db, USERS, uid));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
}

export async function updateUserProfile(uid, changes) {
  const db = getFirebaseFirestore();
  await setDoc(doc(db, USERS, uid), { ...changes, updatedAt: serverTimestamp() }, { merge: true });
}

export default { createUserProfile, getUserProfile, updateUserProfile };
