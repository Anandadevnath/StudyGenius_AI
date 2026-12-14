'use strict';

const fs = require('fs');
const {
  initializeApp,
  getApp,
  getApps,
  cert,
  applicationDefault,
} = require('firebase-admin/app');

const { readEnv } = require('./env');

/**
 * Describes the credential-loading strategy without performing I/O.
 * @returns {{projectId: string, strategy: 'service-account-path'|'application-default'}}
 * @throws {Error} if no credential source is configured
 */
function getFirebaseAdminPlan() {
  const projectId = readEnv('FIREBASE_PROJECT_ID', { required: true });
  const serviceAccountPath = readEnv('FIREBASE_SERVICE_ACCOUNT_PATH', { fallback: '' });
  const adcPath = readEnv('GOOGLE_APPLICATION_CREDENTIALS', { fallback: '' });

  if (serviceAccountPath || readEnv('FIREBASE_SERVICE_ACCOUNT_JSON', { fallback: '' })) {
    return { projectId, strategy: 'service-account-path' };
  }
  if (adcPath) {
    return { projectId, strategy: 'application-default' };
  }

  throw new Error(
    'Firebase Admin credentials are not configured. Set ' +
      'FIREBASE_SERVICE_ACCOUNT_PATH (preferred) or GOOGLE_APPLICATION_CREDENTIALS ' +
      'to a service-account JSON file kept OUTSIDE the repository. ' +
      'See the root README "Firebase Admin (backend)" section.',
  );
}

function buildCredentialOptions() {
  const projectId = readEnv('FIREBASE_PROJECT_ID', { required: true });
  const serviceAccountPath = readEnv('FIREBASE_SERVICE_ACCOUNT_PATH', { fallback: '' });
  const adcPath = readEnv('GOOGLE_APPLICATION_CREDENTIALS', { fallback: '' });

  // Serverless hosts (Vercel) have no key file: accept the JSON as an env var.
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

  if (process.env.NODE_ENV !== 'production') {
    // Verifying Firebase ID tokens only needs Google's public certs + projectId.
    return { projectId };
  }

  // In production, require explicit credentials.
  getFirebaseAdminPlan();
  return { projectId };
}

/** Initializes the Admin app lazily and exactly once. */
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

module.exports = {
  getFirebaseAdminPlan,
  getFirebaseAdmin,
  getAdminAuth,
};
