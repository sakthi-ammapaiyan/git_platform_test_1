import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:firebase_auth/firebase_auth.dart';
import '../../models/user_model.dart';
import '../services/firebase_auth_service.dart';
import '../services/api_service.dart';

enum AuthFlowState {
  initial,
  sendingOtp,
  otpSent,
  verifyingOtp,
  authenticated,
  needsRegistration,
  error,
}

class AuthProvider extends ChangeNotifier {
  final FirebaseAuthService _firebaseAuthService = FirebaseAuthService();
  final ApiService _apiService = ApiService();

  AuthFlowState _state = AuthFlowState.initial;
  String? _rawPhoneNumber; // 10-digit number
  String? _verificationId;
  int? _resendToken;

  int _resendCountdown = 30;
  Timer? _countdownTimer;

  String? _errorMessage;
  String? _successMessage;
  UserModel? _currentUser;
  String? _firebaseIdToken;
  bool _termsAccepted = false;

  // Getters
  AuthFlowState get state => _state;
  String? get rawPhoneNumber => _rawPhoneNumber;
  String? get verificationId => _verificationId;
  int get resendCountdown => _resendCountdown;
  bool get canResendOtp => _resendCountdown <= 0 && _state == AuthFlowState.otpSent;
  String? get errorMessage => _errorMessage;
  String? get successMessage => _successMessage;
  UserModel? get currentUser => _currentUser;
  String? get firebaseIdToken => _firebaseIdToken;
  bool get termsAccepted => _termsAccepted;

  String get fullPhoneNumber => _rawPhoneNumber != null ? '+91$_rawPhoneNumber' : '';

  /// Formatted masked phone number (e.g. +91 ******1234)
  String get maskedPhoneNumber {
    if (_rawPhoneNumber == null || _rawPhoneNumber!.length < 10) return '+91 **********';
    final last4 = _rawPhoneNumber!.substring(_rawPhoneNumber!.length - 4);
    return '+91 ******$last4';
  }

  void setTermsAccepted(bool accepted) {
    _termsAccepted = accepted;
    notifyListeners();
  }

  void setPhoneNumber(String phone) {
    _rawPhoneNumber = phone.trim();
    _errorMessage = null;
    notifyListeners();
  }

  void clearError() {
    _errorMessage = null;
    notifyListeners();
  }

  /// Start 30-second countdown for Resend OTP
  void _startCountdown() {
    _countdownTimer?.cancel();
    _resendCountdown = 30;
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (_resendCountdown > 0) {
        _resendCountdown--;
        notifyListeners();
      } else {
        timer.cancel();
        notifyListeners();
      }
    });
  }

  /// Screen 2: Send OTP
  Future<bool> sendOtp() async {
    if (_rawPhoneNumber == null || _rawPhoneNumber!.length != 10) {
      _errorMessage = 'Please enter a valid 10-digit mobile number.';
      notifyListeners();
      return false;
    }
    if (!RegExp(r'^[6-9]\d{9}$').hasMatch(_rawPhoneNumber!)) {
      _errorMessage = 'Please enter a valid Indian mobile number starting with 6, 7, 8, or 9.';
      notifyListeners();
      return false;
    }
    if (!_termsAccepted) {
      _errorMessage = 'Please accept the Terms of Service & Privacy Policy.';
      notifyListeners();
      return false;
    }

    _state = AuthFlowState.sendingOtp;
    _errorMessage = null;
    notifyListeners();

    final completer = Completer<bool>();

    await _firebaseAuthService.sendOtp(
      fullPhoneNumber: fullPhoneNumber,
      forceResendingToken: _resendToken,
      onCodeSent: (verId) {
        _verificationId = verId;
        _state = AuthFlowState.otpSent;
        _startCountdown();
        notifyListeners();
        if (!completer.isCompleted) completer.complete(true);
      },
      onError: (err) {
        _errorMessage = err;
        _state = AuthFlowState.error;
        notifyListeners();
        if (!completer.isCompleted) completer.complete(false);
      },
      onAutoVerified: (credential) async {
        // Auto-retrieved via Android SMS retriever
        await _handleAutoVerification(credential);
        if (!completer.isCompleted) completer.complete(true);
      },
    );

    return completer.future;
  }

  /// Screen 3: Resend OTP
  Future<void> resendOtp() async {
    if (!canResendOtp) return;
    await sendOtp();
  }

  /// Screen 3: Verify 6-digit OTP
  Future<bool> verifyOtp(String smsCode) async {
    if (_verificationId == null) {
      _errorMessage = 'Verification session expired. Please request a new OTP.';
      _state = AuthFlowState.error;
      notifyListeners();
      return false;
    }
    if (smsCode.length != 6) {
      _errorMessage = 'Please enter all 6 digits of the OTP code.';
      notifyListeners();
      return false;
    }

    _state = AuthFlowState.verifyingOtp;
    _errorMessage = null;
    notifyListeners();

    try {
      final credential = await _firebaseAuthService.verifyOtp(
        verificationId: _verificationId!,
        smsCode: smsCode,
      );

      return await _processAuthenticatedUser(credential.user);
    } on FirebaseAuthException catch (e) {
      _state = AuthFlowState.error;
      switch (e.code) {
        case 'invalid-verification-code':
          _errorMessage = 'Invalid verification code. Please check and re-enter.';
          break;
        case 'session-expired':
          _errorMessage = 'Verification code has expired. Please tap Resend OTP.';
          break;
        default:
          _errorMessage = e.message ?? 'Verification failed.';
      }
      notifyListeners();
      return false;
    } catch (e) {
      _state = AuthFlowState.error;
      _errorMessage = 'Network error during verification: $e';
      notifyListeners();
      return false;
    }
  }

  Future<void> _handleAutoVerification(PhoneAuthCredential credential) async {
    try {
      final userCred = await _firebaseAuthService.signInWithCredential(credential);
      await _processAuthenticatedUser(userCred.user);
    } catch (e) {
      _errorMessage = 'Auto-verification failed: $e';
      _state = AuthFlowState.error;
      notifyListeners();
    }
  }

  /// Verify user record with PostgreSQL backend
  Future<bool> _processAuthenticatedUser(User? user) async {
    if (user == null) {
      _state = AuthFlowState.error;
      _errorMessage = 'User session could not be established.';
      notifyListeners();
      return false;
    }

    _firebaseIdToken = await user.getIdToken();

    try {
      final existingUser = await _apiService.checkProfile(_firebaseIdToken!);
      if (existingUser != null) {
        // Returning user! Bypass registration
        _currentUser = existingUser;
        _state = AuthFlowState.authenticated;
        notifyListeners();
        return true;
      } else {
        // Authenticated phone number, but new user -> needs registration
        _state = AuthFlowState.needsRegistration;
        notifyListeners();
        return true;
      }
    } catch (e) {
      // If backend is running in local dev or offline, fallback safely for UI demonstration
      debugPrint('Backend sync error: $e');
      _state = AuthFlowState.needsRegistration;
      notifyListeners();
      return true;
    }
  }

  /// Screen 4: Register as Customer
  Future<bool> registerCustomer({
    required String fullName,
    String? email,
    required String address,
    required String city,
    double? latitude,
    double? longitude,
  }) async {
    _state = AuthFlowState.verifyingOtp;
    _errorMessage = null;
    notifyListeners();

    try {
      final user = await _apiService.registerCustomer(
        firebaseToken: _firebaseIdToken ?? 'mock_token',
        fullName: fullName,
        email: email,
        address: address,
        city: city,
        latitude: latitude,
        longitude: longitude,
      );

      _currentUser = user;
      _state = AuthFlowState.authenticated;
      notifyListeners();
      return true;
    } catch (e) {
      _errorMessage = e.toString().replaceAll('Exception: ', '');
      _state = AuthFlowState.error;
      notifyListeners();
      return false;
    }
  }

  /// Screen 4: Register as Worker
  Future<bool> registerWorker({
    required String fullName,
    required List<String> serviceCategories,
    required String skillsDescription,
    required int experienceYears,
    required String serviceArea,
    String? certificateDetails,
    String? profilePhotoUrl,
  }) async {
    _state = AuthFlowState.verifyingOtp;
    _errorMessage = null;
    notifyListeners();

    try {
      final user = await _apiService.registerWorker(
        firebaseToken: _firebaseIdToken ?? 'mock_token',
        fullName: fullName,
        serviceCategories: serviceCategories,
        skillsDescription: skillsDescription,
        experienceYears: experienceYears,
        serviceArea: serviceArea,
        certificateDetails: certificateDetails,
        profilePhotoUrl: profilePhotoUrl,
      );

      _currentUser = user;
      _state = AuthFlowState.authenticated;
      notifyListeners();
      return true;
    } catch (e) {
      _errorMessage = e.toString().replaceAll('Exception: ', '');
      _state = AuthFlowState.error;
      notifyListeners();
      return false;
    }
  }

  /// Screen 3: "Change Mobile Number"
  void changeMobileNumber() {
    _countdownTimer?.cancel();
    _verificationId = null;
    _state = AuthFlowState.initial;
    _errorMessage = null;
    notifyListeners();
  }

  /// Refresh Worker Status
  Future<void> refreshWorkerStatus() async {
    if (_firebaseIdToken == null) return;
    try {
      final status = await _apiService.getWorkerStatus(_firebaseIdToken!);
      if (_currentUser?.workerProfile != null) {
        _currentUser = UserModel(
          id: _currentUser!.id,
          firebaseUid: _currentUser!.firebaseUid,
          phoneNumber: _currentUser!.phoneNumber,
          fullName: _currentUser!.fullName,
          role: _currentUser!.role,
          workerProfile: WorkerProfile(
            serviceCategories: _currentUser!.workerProfile!.serviceCategories,
            skillsDescription: _currentUser!.workerProfile!.skillsDescription,
            experienceYears: _currentUser!.workerProfile!.experienceYears,
            serviceArea: _currentUser!.workerProfile!.serviceArea,
            verificationStatus: status,
          ),
        );
        notifyListeners();
      }
    } catch (e) {
      debugPrint('Failed to refresh status: $e');
    }
  }

  /// Sign out
  Future<void> signOut() async {
    await _firebaseAuthService.signOut();
    _countdownTimer?.cancel();
    _state = AuthFlowState.initial;
    _currentUser = null;
    _firebaseIdToken = null;
    _rawPhoneNumber = null;
    _verificationId = null;
    _termsAccepted = false;
    _errorMessage = null;
    notifyListeners();
  }

  @override
  void dispose() {
    _countdownTimer?.cancel();
    super.dispose();
  }
}
