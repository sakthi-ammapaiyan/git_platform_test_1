import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/constants/colors.dart';
import '../core/providers/auth_provider.dart';
import '../models/user_model.dart';
import '../widgets/app_header.dart';
import '../widgets/custom_button.dart';
import '../widgets/otp_input_field.dart';
import 'user_registration_screen.dart';
import 'customer_dashboard_screen.dart';
import 'worker_dashboard_screen.dart';
import 'pending_verification_screen.dart';
import 'admin_dashboard_screen.dart';

class OtpVerificationScreen extends StatefulWidget {
  const OtpVerificationScreen({super.key});

  @override
  State<OtpVerificationScreen> createState() => _OtpVerificationScreenState();
}

class _OtpVerificationScreenState extends State<OtpVerificationScreen> {
  String _enteredOtp = '';
  bool _isSuccess = false;

  void _verifyOtp() async {
    final auth = context.read<AuthProvider>();
    if (_enteredOtp.length != 6) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please enter all 6 digits of the OTP code.'),
          backgroundColor: AppColors.errorRed,
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }

    final success = await auth.verifyOtp(_enteredOtp);
    if (success && mounted) {
      setState(() => _isSuccess = true);
      await Future.delayed(const Duration(milliseconds: 600));

      if (!mounted) return;

      if (auth.state == AuthFlowState.needsRegistration) {
        Navigator.pushAndRemoveUntil(
          context,
          MaterialPageRoute(builder: (_) => const UserRegistrationScreen()),
          (route) => false,
        );
      } else if (auth.currentUser != null) {
        final user = auth.currentUser!;
        Widget targetDashboard;

        switch (user.role) {
          case UserRole.worker:
            if (user.workerProfile?.verificationStatus == VerificationStatus.approved) {
              targetDashboard = const WorkerDashboardScreen();
            } else {
              targetDashboard = const PendingVerificationScreen();
            }
            break;
          case UserRole.admin:
          case UserRole.helpline:
            targetDashboard = const AdminDashboardScreen();
            break;
          case UserRole.customer:
          default:
            targetDashboard = const CustomerDashboardScreen();
            break;
        }

        Navigator.pushAndRemoveUntil(
          context,
          MaterialPageRoute(builder: (_) => targetDashboard),
          (route) => false,
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final isVerifying = auth.state == AuthFlowState.verifyingOtp;
    final hasError = auth.state == AuthFlowState.error && auth.errorMessage != null;

    return Scaffold(
      backgroundColor: AppColors.backgroundCream,
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 24.0, vertical: 16.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              AppHeader(
                showBackButton: true,
                onBack: () {
                  auth.changeMobileNumber();
                  Navigator.pop(context);
                },
                compact: true,
              ),
              const SizedBox(height: 32),
              // Heading
              const Text(
                'Enter Verification\nCode',
                style: TextStyle(
                  fontSize: 28,
                  fontWeight: FontWeight.w800,
                  color: AppColors.navyText,
                  height: 1.2,
                  letterSpacing: -0.5,
                ),
              ),
              const SizedBox(height: 12),
              // Masked mobile number and Change number option
              Row(
                children: [
                  const Text(
                    'Code sent to ',
                    style: TextStyle(
                      fontSize: 14,
                      color: AppColors.navyTextMuted,
                    ),
                  ),
                  Text(
                    auth.maskedPhoneNumber,
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: AppColors.navyText,
                    ),
                  ),
                  const SizedBox(width: 8),
                  InkWell(
                    onTap: () {
                      auth.changeMobileNumber();
                      Navigator.pop(context);
                    },
                    borderRadius: BorderRadius.circular(4),
                    child: const Padding(
                      padding: EdgeInsets.symmetric(horizontal: 4, vertical: 2),
                      child: Text(
                        'Change',
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                          color: AppColors.primaryOrange,
                          decoration: TextDecoration.underline,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 36),
              // Six OTP Input Boxes
              OtpInputField(
                length: 6,
                hasError: hasError,
                onChanged: (val) {
                  setState(() => _enteredOtp = val);
                  if (auth.errorMessage != null) {
                    auth.clearError();
                  }
                },
                onCompleted: (val) {
                  setState(() => _enteredOtp = val);
                  _verifyOtp();
                },
              ),
              const SizedBox(height: 16),
              // Resend OTP Countdown section
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  auth.canResendOtp
                      ? TextButton(
                          onPressed: () => auth.resendOtp(),
                          style: TextButton.styleFrom(
                            padding: EdgeInsets.zero,
                            minimumSize: Size.zero,
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                          ),
                          child: const Text(
                            'Resend OTP via SMS',
                            style: TextStyle(
                              color: AppColors.primaryOrange,
                              fontWeight: FontWeight.w700,
                              fontSize: 13.5,
                            ),
                          ),
                        )
                      : Text(
                          'Resend OTP in ${auth.resendCountdown}s',
                          style: const TextStyle(
                            color: AppColors.textMuted,
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                  Row(
                    children: const [
                      Icon(Icons.lock_clock_outlined, size: 14, color: AppColors.textMuted),
                      SizedBox(width: 4),
                      Text(
                        'Expires in 10 mins',
                        style: TextStyle(fontSize: 11.5, color: AppColors.textMuted),
                      ),
                    ],
                  ),
                ],
              ),
              // Error Banner
              if (hasError) ...[
                const SizedBox(height: 18),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                  decoration: BoxDecoration(
                    color: AppColors.errorRedBg,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: AppColors.errorRed.withOpacity(0.3)),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.cancel_outlined, color: AppColors.errorRed, size: 20),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          auth.errorMessage!,
                          style: const TextStyle(
                            fontSize: 13,
                            color: AppColors.errorRed,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
              // Success Banner
              if (_isSuccess) ...[
                const SizedBox(height: 18),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                  decoration: BoxDecoration(
                    color: AppColors.successGreenBg,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: AppColors.successGreen.withOpacity(0.3)),
                  ),
                  child: Row(
                    children: const [
                      Icon(Icons.check_circle_outline_rounded, color: AppColors.successGreen, size: 20),
                      SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          'Mobile verified successfully! Redirecting...',
                          style: TextStyle(
                            fontSize: 13,
                            color: AppColors.successGreen,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
              const SizedBox(height: 36),
              // Verify & Continue Button
              CustomPrimaryButton(
                text: 'Verify & Continue',
                isLoading: isVerifying,
                onPressed: (isVerifying || _enteredOtp.length != 6) ? null : _verifyOtp,
              ),
              const SizedBox(height: 24),
              // Security info note
              Center(
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                  decoration: BoxDecoration(
                    color: AppColors.paleGreen,
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: const [
                      Icon(Icons.verified_user_rounded, color: AppColors.primaryGreen, size: 14),
                      SizedBox(width: 6),
                      Text(
                        'Firebase Secure SMS Gateway Active',
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                          color: AppColors.primaryGreen,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
