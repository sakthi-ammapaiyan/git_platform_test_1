const admin = require('firebase-admin');
const dotenv = require('dotenv');

dotenv.config();

let db;
let auth;
let isFirebaseConnected = false;

try {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  let privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (privateKey) {
    privateKey = privateKey.replace(/\\n/g, '\n');
  }

  if (projectId && clientEmail && privateKey) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey,
      }),
    });
    db = admin.firestore();
    auth = admin.auth();
    isFirebaseConnected = true;
    console.log(`[Firebase Admin SDK] Successfully initialized for project: ${projectId}`);
  } else {
    console.warn('[Firebase Admin SDK] Missing Firebase credentials in .env. Initializing in Fallback Memory/File Mode.');
  }
} catch (error) {
  console.error('[Firebase Admin SDK Error]:', error.message);
}

module.exports = {
  admin,
  db,
  auth,
  isFirebaseConnected: () => isFirebaseConnected
};
