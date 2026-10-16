import 'dart:async';
import 'package:firebase_auth/firebase_auth.dart';

class FirebaseAuthService {
  final FirebaseAuth _auth = FirebaseAuth.instance;

  String? _verificationId;
  int? _resendToken;

  String? get verificationId => _verificationId;
  int? get resendToken => _resendToken;
  User? get currentUser => _auth.currentUser;

  /// Send SMS OTP using Firebase Phone Authentication
  Future<void> sendOtp({
    required String fullPhoneNumber,
    required Function(String verificationId) onCodeSent,
    required Function(String errorMessage) onError,
    required Function(PhoneAuthCredential credential) onAutoVerified,
    int? forceResendingToken,
  }) async {
    try {
      await _auth.verifyPhoneNumber(
        phoneNumber: fullPhoneNumber,
        timeout: const Duration(seconds: 60),
        forceResendingToken: forceResendingToken ?? _resendToken,
        verificationCompleted: (PhoneAuthCredential credential) async {
          // Instant Android auto-retrieval
          onAutoVerified(credential);
        },
        verificationFailed: (FirebaseAuthException e) {
          String message = 'Phone verification failed';
          switch (e.code) {
            case 'invalid-phone-number':
              message = 'The provided phone number is invalid.';
              break;
            case 'too-many-requests':
              message = 'Too many requests. Please try again after some time.';
              break;
            case 'quota-exceeded':
              message = 'SMS quota exceeded for today. Please contact support.';
              break;
            case 'app-not-authorized':
              message = 'Firebase app not authorized. Ensure Android SHA fingerprints are registered.';
              break;
            default:
              message = e.message ?? 'Authentication error occurred.';
          }
          onError(message);
        },
        codeSent: (String verificationId, int? resendToken) {
          _verificationId = verificationId;
          _resendToken = resendToken;
          onCodeSent(verificationId);
        },
        codeAutoRetrievalTimeout: (String verificationId) {
          _verificationId = verificationId;
        },
      );
    } catch (e) {
      onError('Unexpected error sending verification code: $e');
    }
  }

  /// Verify 6-digit OTP code against the verificationId
  Future<UserCredential> verifyOtp({
    required String verificationId,
    required String smsCode,
  }) async {
    final credential = PhoneAuthProvider.credential(
      verificationId: verificationId,
      smsCode: smsCode,
    );
    return await _auth.signInWithCredential(credential);
  }

  /// Complete sign in with auto-retrieved credential
  Future<UserCredential> signInWithCredential(PhoneAuthCredential credential) async {
    return await _auth.signInWithCredential(credential);
  }

  /// Fetch Firebase JWT ID Token for FastAPI backend authorization
  Future<String?> getIdToken({bool forceRefresh = false}) async {
    final user = _auth.currentUser;
    if (user == null) return null;
    return await user.getIdToken(forceRefresh);
  }

  /// Sign out the current user
  Future<void> signOut() async {
    await _auth.signOut();
    _verificationId = null;
    _resendToken = null;
  }
}
