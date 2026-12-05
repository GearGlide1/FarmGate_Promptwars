import { initializeApp, applicationDefault, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase } from 'firebase-admin/database';

export const projectId = process.env.FIREBASE_PROJECT_ID || 'farmgate-81a7b';
export const databaseURL = process.env.FIREBASE_DATABASE_URL || 'https://farmgate-81a7b-default-rtdb.asia-southeast1.firebasedatabase.app';

export function firebaseApp() {
  return getApps()[0] || initializeApp({
    credential: applicationDefault(),
    projectId,
    databaseURL,
  });
}

export function firebaseAuth() { return getAuth(firebaseApp()); }
export function realtimeDatabase() { return getDatabase(firebaseApp()); }
