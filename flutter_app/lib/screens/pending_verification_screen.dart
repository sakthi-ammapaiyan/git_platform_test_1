import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/constants/colors.dart';
import '../core/providers/auth_provider.dart';
import '../models/user_model.dart';
import '../widgets/custom_button.dart';
import 'welcome_screen.dart';
import 'worker_dashboard_screen.dart';

class PendingVerificationScreen extends StatefulWidget {
  const PendingVerificationScreen({super.key});

  @override
  State<PendingVerificationScreen> createState() => _PendingVerificationScreenState();
}

class _PendingVerificationScreenState extends State<PendingVerificationScreen> {
  bool _isChecking = false;

  void _checkStatus() async {
    setState(() => _isChecking = true);
    final auth = context.read<AuthProvider>();
    await auth.refreshWorkerStatus();
    setState(() => _isChecking = false);

    if (auth.currentUser?.workerProfile?.verificationStatus == VerificationStatus.approved) {
      if (mounted) {
        Navigator.pushReplacement(
          context,
          MaterialPageRoute(builder: (_) => const WorkerDashboardScreen()),
        );
      }
    } else {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Your application is still under review by the cooperative committee.'),
            backgroundColor: AppColors.warningAmber,
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final user = auth.currentUser;

    return Scaffold(
      backgroundColor: AppColors.backgroundCream,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        title: const Text(
          'Verification Status',
          style: TextStyle(color: AppColors.navyText, fontWeight: FontWeight.w700),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.logout_rounded, color: AppColors.errorRed),
            onPressed: () async {
              await auth.signOut();
              if (context.mounted) {
                Navigator.pushAndRemoveUntil(
                  context,
                  MaterialPageRoute(builder: (_) => const WelcomeScreen()),
                  (route) => false,
                );
              }
            },
          ),
        ],
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Status Hero Illustration & Badge
              Center(
                child: Container(
                  width: 90,
                  height: 90,
                  decoration: BoxDecoration(
                    color: const Color(0xFFFFFBEB),
                    shape: BoxShape.circle,
                    border: Border.all(color: AppColors.warningAmber, width: 2),
                  ),
                  child: const Icon(Icons.hourglass_top_rounded, color: AppColors.warningAmber, size: 48),
                ),
              ),
              const SizedBox(height: 20),
              const Text(
                'Your profile is under verification.',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w800,
                  color: AppColors.navyText,
                  height: 1.25,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'Vanakkam ${user?.fullName ?? ''}! We have received your worker application for Sakthi Seva Cooperative. Our verification team is currently validating your credentials.',
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 13.5,
                  color: AppColors.navyTextMuted,
                  height: 1.4,
                ),
              ),
              const SizedBox(height: 28),
              // Timeline Steps
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: AppColors.borderGrey),
                ),
                child: Column(
                  children: [
                    _buildTimelineItem(
                      title: 'Mobile Number Verified',
                      subtitle: auth.fullPhoneNumber.isNotEmpty ? auth.fullPhoneNumber : 'SMS OTP authenticated',
                      isCompleted: true,
                    ),
                    _buildDivider(isCompleted: true),
                    _buildTimelineItem(
                      title: 'Cooperative Background Check',
                      subtitle: 'Reviewing trade experience & local service area',
                      isCompleted: false,
                      isInProgress: true,
                    ),
                    _buildDivider(isCompleted: false),
                    _buildTimelineItem(
                      title: 'Practical Assessment / Certificate',
                      subtitle: 'Technical panel verification of trade skills',
                      isCompleted: false,
                    ),
                    _buildDivider(isCompleted: false),
                    _buildTimelineItem(
                      title: 'Cooperative ID & Live Activation',
                      subtitle: 'Ready to receive direct household gig requests',
                      isCompleted: false,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),
              // Helpline Card
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AppColors.paleGreen,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: AppColors.primaryGreen.withOpacity(0.2)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.support_agent_rounded, color: AppColors.primaryGreen, size: 36),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: const [
                          Text(
                            'Need fast-track verification?',
                            style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: AppColors.primaryGreen),
                          ),
                          SizedBox(height: 2),
                          Text(
                            'Call Sakthi Seva Worker Helpline:\n1800-425-SEVA (Toll Free, 9 AM - 6 PM)',
                            style: TextStyle(fontSize: 12, color: AppColors.navyTextMuted),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 28),
              CustomPrimaryButton(
                text: 'Refresh Verification Status',
                isLoading: _isChecking,
                onPressed: _isChecking ? null : _checkStatus,
              ),
              const SizedBox(height: 12),
              CustomOutlineButton(
                text: 'Sign Out',
                onPressed: () async {
                  await auth.signOut();
                  if (context.mounted) {
                    Navigator.pushAndRemoveUntil(
                      context,
                      MaterialPageRoute(builder: (_) => const WelcomeScreen()),
                      (route) => false,
                    );
                  }
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildTimelineItem({
    required String title,
    required String subtitle,
    required bool isCompleted,
    bool isInProgress = false,
  }) {
    Color iconColor;
    Color bgColor;
    IconData icon;

    if (isCompleted) {
      iconColor = AppColors.primaryGreen;
      bgColor = AppColors.paleGreen;
      icon = Icons.check_circle_rounded;
    } else if (isInProgress) {
      iconColor = AppColors.warningAmber;
      bgColor = const Color(0xFFFFFBEB);
      icon = Icons.sync_rounded;
    } else {
      iconColor = AppColors.textMuted;
      bgColor = const Color(0xFFF1F5F9);
      icon = Icons.radio_button_unchecked_rounded;
    }

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          padding: const EdgeInsets.all(4),
          decoration: BoxDecoration(
            color: bgColor,
            shape: BoxShape.circle,
          ),
          child: Icon(icon, color: iconColor, size: 20),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: TextStyle(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                  color: isCompleted || isInProgress ? AppColors.navyText : AppColors.textMuted,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                subtitle,
                style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildDivider({required bool isCompleted}) {
    return Container(
      margin: const EdgeInsets.only(left: 14),
      height: 22,
      alignment: Alignment.centerLeft,
      child: Container(
        width: 2,
        height: 22,
        color: isCompleted ? AppColors.primaryGreen : AppColors.borderGrey,
      ),
    );
  }
}
