import { Platform } from 'react-native';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  getReactNativePersistence,
  initializeAuth,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

function readPublicConfig() {
  return {
    EXPO_PUBLIC_FIREBASE_API_KEY: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
    EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    EXPO_PUBLIC_FIREBASE_APP_ID: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  };
}

export function getFirebaseClientConfig() {
  const env = readPublicConfig();
  const missing = Object.keys(env).filter((key) => !env[key] || env[key].trim() === '');

  if (missing.length > 0) {
    throw new Error(
      'Firebase client configuration is incomplete.\n' +
        `Missing EXPO_PUBLIC_* variables: ${missing.join(', ')}\n` +
        'Create a .env file in mobile/ (copy mobile/.env.example) and fill in ' +
        'the values from your Firebase project settings. See docs/firebase-setup.md and ' +
        'the root README "Firebase configuration" section.\n' +
        'These are public client values — never put private keys here.',
    );
  }

  return {
    apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY,
    authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.EXPO_PUBLIC_FIREBASE_APP_ID,
  };
}

export function getFirebaseApp() {
  if (getApps().length > 0) {
    return getApp();
  }
  return initializeApp(getFirebaseClientConfig());
}

let authInstance = null;

export function getFirebaseAuth() {
  if (authInstance) {
    return authInstance;
  }
  const app = getFirebaseApp();
  try {
    const asyncStorage = require('@react-native-async-storage/async-storage').default;
    authInstance = initializeAuth(app, {
      persistence:
        Platform.OS === 'web'
          ? browserLocalPersistence
          : getReactNativePersistence(asyncStorage),
    });
  } catch (_error) {
    authInstance = getAuth(app);
  }
  return authInstance;
}

export function getFirebaseFirestore() {
  return getFirestore(getFirebaseApp());
}

export default {
  getFirebaseClientConfig,
  getFirebaseApp,
  getFirebaseAuth,
  getFirebaseFirestore,
};
