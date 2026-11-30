import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/constants/colors.dart';
import '../core/providers/auth_provider.dart';
import '../widgets/app_header.dart';
import '../widgets/custom_button.dart';
import '../widgets/phone_input_field.dart';
import 'otp_verification_screen.dart';

class MobileLoginScreen extends StatefulWidget {
  const MobileLoginScreen({super.key});

  @override
  State<MobileLoginScreen> createState() => _MobileLoginScreenState();
}

class _MobileLoginScreenState extends State<MobileLoginScreen> {
  final TextEditingController _phoneController = TextEditingController();
  String? _phoneValidationError;

  @override
  void initState() {
    super.initState();
    final auth = context.read<AuthProvider>();
    if (auth.rawPhoneNumber != null) {
      _phoneController.text = auth.rawPhoneNumber!;
    }
  }

  @override
  void dispose() {
    _phoneController.dispose();
    super.dispose();
  }

  static const Set<String> _dummyNumbers = {
    '0000000000', '1111111111', '2222222222', '3333333333', '4444444444',
    '5555555555', '6666666666', '7777777777', '8888888888', '9999999999',
    '1234567890', '0123456789', '9876543210', '0987654321', '1122334455', '1212121212'
  };

  void _validateAndSubmit() async {
    final text = _phoneController.text.trim();
    final clean = text.replaceAll(RegExp(r'[\s\-\(\)]'), '');
    final bool allSameDigit = clean.isNotEmpty && clean.split('').toSet().length == 1;

    setState(() {
      if (clean.isEmpty || clean.length != 10 || !RegExp(r'^[6-9]\d{9}$').hasMatch(clean) || _dummyNumbers.contains(clean) || allSameDigit) {
        _phoneValidationError = 'Enter a valid 10-digit Indian mobile number.';
      } else {
        _phoneValidationError = null;
      }
    });

    if (_phoneValidationError != null) return;

    final auth = context.read<AuthProvider>();
    if (!auth.termsAccepted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please accept the Terms of Service & Privacy Policy to proceed.'),
          backgroundColor: AppColors.errorRed,
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }

    auth.setPhoneNumber(text);
    final success = await auth.sendOtp();
    if (success && mounted) {
      Navigator.push(
        context,
        MaterialPageRoute(builder: (_) => const OtpVerificationScreen()),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final isLoading = auth.state == AuthFlowState.sendingOtp;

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
                onBack: () => Navigator.pop(context),
                compact: true,
              ),
              const SizedBox(height: 32),
              // Heading
              const Text(
                'Verify Your\nMobile Number',
                style: TextStyle(
                  fontSize: 28,
                  fontWeight: FontWeight.w800,
                  color: AppColors.navyText,
                  height: 1.2,
                  letterSpacing: -0.5,
                ),
              ),
              const SizedBox(height: 10),
              // Subtitle
              const Text(
                'Enter your mobile number to continue securely. We will send an SMS with a 6-digit OTP.',
                style: TextStyle(
                  fontSize: 14,
                  height: 1.4,
                  color: AppColors.navyTextMuted,
                ),
              ),
              const SizedBox(height: 32),
              // Phone Input
              PhoneInputField(
                controller: _phoneController,
                errorText: _phoneValidationError,
                enabled: !isLoading,
                onChanged: (val) {
                  if (_phoneValidationError != null) {
                    setState(() => _phoneValidationError = null);
                  }
                },
                onSubmitted: _validateAndSubmit,
              ),
              const SizedBox(height: 20),
              // Terms & Privacy Checkbox
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(
                    height: 24,
                    width: 24,
                    child: Checkbox(
                      value: auth.termsAccepted,
                      activeColor: AppColors.primaryOrange,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(5),
                      ),
                      onChanged: (val) => auth.setTermsAccepted(val ?? false),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: GestureDetector(
                      onTap: () => auth.setTermsAccepted(!auth.termsAccepted),
                      child: RichText(
                        text: const TextSpan(
                          style: TextStyle(fontSize: 12.5, color: AppColors.navyTextMuted, height: 1.3),
                          children: [
                            TextSpan(text: 'I agree to Sakthi Seva’s '),
                            TextSpan(
                              text: 'Terms of Service',
                              style: TextStyle(
                                color: AppColors.primaryOrange,
                                fontWeight: FontWeight.bold,
                                decoration: TextDecoration.underline,
                              ),
                            ),
                            TextSpan(text: ' and '),
                            TextSpan(
                              text: 'Privacy Policy',
                              style: TextStyle(
                                color: AppColors.primaryOrange,
                                fontWeight: FontWeight.bold,
                                decoration: TextDecoration.underline,
                              ),
                            ),
                            TextSpan(text: ' as a cooperative member.'),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              if (auth.errorMessage != null) ...[
                const SizedBox(height: 16),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: AppColors.errorRedBg,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AppColors.errorRed.withOpacity(0.3)),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.error_outline_rounded, color: AppColors.errorRed, size: 20),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          auth.errorMessage!,
                          style: const TextStyle(
                            fontSize: 12.5,
                            color: AppColors.errorRed,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
              const SizedBox(height: 36),
              // Send OTP Button
              CustomPrimaryButton(
                text: 'Send OTP',
                isLoading: isLoading,
                onPressed: isLoading ? null : _validateAndSubmit,
              ),
              const SizedBox(height: 24),
              // Security note
              Center(
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: const [
                    Icon(Icons.shield_outlined, size: 16, color: AppColors.primaryGreen),
                    SizedBox(width: 6),
                    Text(
                      'Your information is protected by 256-bit encryption.',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w500,
                        color: AppColors.primaryGreen,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
