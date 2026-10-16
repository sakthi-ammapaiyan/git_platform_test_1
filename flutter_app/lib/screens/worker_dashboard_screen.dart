import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/constants/colors.dart';
import '../core/providers/auth_provider.dart';
import 'welcome_screen.dart';

class WorkerDashboardScreen extends StatefulWidget {
  const WorkerDashboardScreen({super.key});

  @override
  State<WorkerDashboardScreen> createState() => _WorkerDashboardScreenState();
}

class _WorkerDashboardScreenState extends State<WorkerDashboardScreen> {
  bool _isOnline = true;

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final user = auth.currentUser;
    final worker = user?.workerProfile;
    final workerName = user?.fullName.isNotEmpty == true ? user!.fullName : 'Cooperative Worker';

    return Scaffold(
      backgroundColor: AppColors.backgroundCream,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        title: Row(
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(color: AppColors.primaryGreen, width: 2),
              ),
              child: ClipOval(
                child: Image.asset(
                  'assets/images/sakthi_profile.jpg',
                  fit: BoxFit.cover,
                  errorBuilder: (_, __, ___) => const Icon(
                    Icons.engineering_rounded,
                    color: AppColors.primaryGreen,
                    size: 22,
                  ),
                ),
              ),
            ),
            const SizedBox(width: 10),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  workerName,
                  style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: AppColors.navyText),
                ),
                Text(
                  worker?.serviceCategories.join(', ') ?? 'Service Professional',
                  style: const TextStyle(fontSize: 11, color: AppColors.primaryGreen, fontWeight: FontWeight.w600),
                ),
              ],
            ),
          ],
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
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Online / Offline Toggle Card
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.borderGrey),
              ),
              child: Row(
                children: [
                  Container(
                    width: 12,
                    height: 12,
                    decoration: BoxDecoration(
                      color: _isOnline ? AppColors.successGreen : AppColors.textMuted,
                      shape: BoxShape.circle,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Text(
                    _isOnline ? 'Online • Accepting Local Jobs' : 'Offline • Duty Paused',
                    style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: AppColors.navyText),
                  ),
                  const Spacer(),
                  Switch(
                    value: _isOnline,
                    activeColor: AppColors.primaryGreen,
                    onChanged: (val) => setState(() => _isOnline = val),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            // Today's Stats
            Row(
              children: [
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: AppColors.borderGrey),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: const [
                        Text('Today\'s Payout', style: TextStyle(fontSize: 12, color: AppColors.textMuted)),
                        SizedBox(height: 6),
                        Text('₹1,450', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: AppColors.primaryGreen)),
                        Text('Direct to Bank A/C', style: TextStyle(fontSize: 10.5, color: AppColors.primaryGreen)),
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: AppColors.borderGrey),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: const [
                        Text('Completed Jobs', style: TextStyle(fontSize: 12, color: AppColors.textMuted)),
                        SizedBox(height: 6),
                        Text('3 Jobs', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: AppColors.primaryOrange)),
                        Text('★ 4.9 Rating', style: TextStyle(fontSize: 10.5, color: AppColors.primaryOrange)),
                      ],
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            // Cooperative Welfare Banner
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AppColors.paleGreen,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.primaryGreen.withOpacity(0.2)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.health_and_safety_rounded, color: AppColors.primaryGreen, size: 36),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: const [
                        Text(
                          'Cooperative Insurance Active',
                          style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: AppColors.primaryGreen),
                        ),
                        SizedBox(height: 2),
                        Text(
                          '₹5,00,000 accidental cover & pension welfare fund linked to your Seva ID.',
                          style: TextStyle(fontSize: 11.5, color: AppColors.navyTextMuted, height: 1.25),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 24),
            // Assigned Gig / Request
            const Text(
              'Incoming Job Nearby',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AppColors.navyText),
            ),
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: AppColors.primaryOrange.withOpacity(0.4)),
                boxShadow: [
                  BoxShadow(
                    color: AppColors.primaryOrange.withOpacity(0.06),
                    blurRadius: 10,
                  ),
                ],
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFFF2DF),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: const Text(
                          'Immediate Requirement • 1.2 km away',
                          style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: AppColors.primaryOrange),
                        ),
                      ),
                      const Text(
                        '₹450 Est.',
                        style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: AppColors.navyText),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  const Text(
                    'Ceiling Fan Wiring & Regulator Replacement',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: AppColors.navyText),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Customer: Ananya R. • 42, 3rd Cross, Ramanathapuram',
                    style: TextStyle(fontSize: 12.5, color: AppColors.textMuted),
                  ),
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton(
                          onPressed: () {},
                          style: OutlinedButton.styleFrom(
                            side: const BorderSide(color: AppColors.textMuted),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
                          ),
                          child: const Text('Decline', style: TextStyle(color: AppColors.textMuted)),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: ElevatedButton(
                          onPressed: () {},
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppColors.primaryGreen,
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
                          ),
                          child: const Text('Accept Job', style: TextStyle(color: Colors.white)),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
