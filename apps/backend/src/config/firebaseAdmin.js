'use strict';

const fs = require('fs');
const { initializeApp, getApp, getApps, cert, applicationDefault } = require('firebase-admin/app');

const { readEnv } = require('./env');

function buildCredentialOptions() {
  const projectId = readEnv('FIREBASE_PROJECT_ID', { required: true });
  const serviceAccountPath = readEnv('FIREBASE_SERVICE_ACCOUNT_PATH', { fallback: '' });
  const adcPath = readEnv('GOOGLE_APPLICATION_CREDENTIALS', { fallback: '' });

  const serviceAccountJson = readEnv('FIREBASE_SERVICE_ACCOUNT_JSON', { fallback: '' });
  if (serviceAccountJson) {
    return { projectId, credential: cert(JSON.parse(serviceAccountJson)) };
  }

  if (serviceAccountPath && fs.existsSync(serviceAccountPath)) {
    const raw = fs.readFileSync(serviceAccountPath, 'utf8');
    const serviceAccount = JSON.parse(raw);
    return {
      projectId,
      credential: cert(serviceAccount),
    };
  }

  if (adcPath) {
    return {
      projectId,
      credential: applicationDefault(),
    };
  }

  return { projectId };
}

function getFirebaseAdmin() {
  if (getApps().length > 0) {
    return getApp();
  }
  return initializeApp(buildCredentialOptions());
}

function getAdminAuth() {
  const { getAuth } = require('firebase-admin/auth');
  const app = getFirebaseAdmin();
  return getAuth(app);
}

module.exports = { getAdminAuth };
