"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.onUserCreated = exports.suspendUser = exports.approveWorker = exports.setAdminClaim = void 0;
const functions = require("firebase-functions");
const admin = require("firebase-admin");
admin.initializeApp();
const db = admin.firestore();
/**
 * Callable Function: Assign Admin Role via Firebase Admin Custom Claims
 * Enforces that only existing admins (or initial bootstrap key) can grant admin privileges.
 */
exports.setAdminClaim = functions.https.onCall(async (data, context) => {
    // Check authorization
    const isCallerAdmin = context.auth?.token?.admin === true;
    const bootstrapKey = data.bootstrapKey;
    const validBootstrap = process.env.ADMIN_BOOTSTRAP_SECRET && bootstrapKey === process.env.ADMIN_BOOTSTRAP_SECRET;
    if (!isCallerAdmin && !validBootstrap) {
        throw new functions.https.HttpsError('permission-denied', 'Only existing administrators can assign administrative privileges.');
    }
    const targetUid = data.uid;
    if (!targetUid) {
        throw new functions.https.HttpsError('invalid-argument', 'Target user UID is required.');
    }
    // Set Firebase Auth custom claims
    await admin.auth().setCustomUserClaims(targetUid, {
        admin: true,
        role: 'admin'
    });
    // Update profile in Firestore
    await db.collection('users').doc(targetUid).set({
        role: 'admin',
        accountStatus: 'active',
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    // Log audit
    await db.collection('audit_logs').add({
        action: 'ADMIN_CLAIM_GRANTED',
        targetUid,
        grantedBy: context.auth?.uid || 'bootstrap',
        timestamp: admin.firestore.FieldValue.serverTimestamp()
    });
    return { success: true, message: `Admin privileges granted to user ${targetUid}` };
});
/**
 * Callable Function: Cooperative Admin Worker Approval
 * Authorizes a worker account so they can accept live marketplace jobs.
 */
exports.approveWorker = functions.https.onCall(async (data, context) => {
    // Ensure caller is an authenticated admin
    if (context.auth?.token?.admin !== true) {
        throw new functions.https.HttpsError('permission-denied', 'Cooperative administrator authorization required to approve workers.');
    }
    const targetUid = data.uid;
    if (!targetUid) {
        throw new functions.https.HttpsError('invalid-argument', 'Target worker UID is required.');
    }
    // Update worker profile
    await db.collection('users').doc(targetUid).update({
        workerVerificationStatus: 'approved',
        accountStatus: 'active',
        approvedAt: admin.firestore.FieldValue.serverTimestamp(),
        approvedBy: context.auth.uid
    });
    // Audit trail
    await db.collection('audit_logs').add({
        action: 'WORKER_APPROVED',
        targetUid,
        adminUid: context.auth.uid,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
    });
    return { success: true, message: `Worker ${targetUid} approved successfully.` };
});
/**
 * Callable Function: Admin User Account Suspension
 * Enables administrators to lock access for suspended accounts.
 */
exports.suspendUser = functions.https.onCall(async (data, context) => {
    if (context.auth?.token?.admin !== true) {
        throw new functions.https.HttpsError('permission-denied', 'Only administrators can suspend user accounts.');
    }
    const { uid, reason = 'Administrative safety review' } = data;
    if (!uid) {
        throw new functions.https.HttpsError('invalid-argument', 'Target user UID is required.');
    }
    await db.collection('users').doc(uid).update({
        accountStatus: 'suspended',
        suspensionReason: reason,
        suspendedAt: admin.firestore.FieldValue.serverTimestamp(),
        suspendedBy: context.auth.uid
    });
    await db.collection('audit_logs').add({
        action: 'USER_SUSPENDED',
        targetUid: uid,
        reason,
        adminUid: context.auth.uid,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
    });
    return { success: true, message: `User ${uid} suspended.` };
});
/**
 * Firestore Trigger: On User Document Created
 * Enforces role security invariants (public cannot self-assign admin)
 */
exports.onUserCreated = functions.firestore
    .document('users/{userId}')
    .onCreate(async (snap, context) => {
    const data = snap.data();
    const userId = context.params.userId;
    // Safety check: Never permit public creation of admin role in Firestore
    if (data.role === 'admin') {
        const authUser = await admin.auth().getUser(userId).catch(() => null);
        const hasAdminClaim = authUser?.customClaims?.admin === true;
        if (!hasAdminClaim) {
            console.warn(`[Security Alert] User ${userId} attempted to create unverified admin role. Reverting to customer.`);
            await snap.ref.update({
                role: 'customer',
                securityViolation: 'Unverified admin creation blocked'
            });
        }
    }
    // Log user creation
    await db.collection('audit_logs').add({
        action: 'USER_REGISTERED',
        uid: userId,
        role: data.role || 'customer',
        phoneNumber: data.phoneNumber || 'unknown',
        timestamp: admin.firestore.FieldValue.serverTimestamp()
    });
});
//# sourceMappingURL=index.js.map