import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/constants/colors.dart';
import '../core/providers/auth_provider.dart';
import 'welcome_screen.dart';

class AdminDashboardScreen extends StatefulWidget {
  const AdminDashboardScreen({super.key});

  @override
  State<AdminDashboardScreen> createState() => _AdminDashboardScreenState();
}

class _AdminDashboardScreenState extends State<AdminDashboardScreen> {
  final List<Map<String, dynamic>> _pendingWorkers = [
    {
      'id': 'w_100',
      'name': 'M. Sakthi',
      'phone': '+91 6369639448',
      'photo': 'assets/images/sakthi_profile.jpg',
      'trades': ['Technician', 'Electrician'],
      'experience': 4,
      'area': 'Thippampatti, Dharmapuri',
      'cert': 'Aadhaar Verified (Sakthi122007) • State Board SSLC #24434616',
    },
    {
      'id': 'w_101',
      'name': 'K. Selvan',
      'phone': '+91 98421 78901',
      'photo': null,
      'trades': ['Electrician', 'Technician'],
      'experience': 5,
      'area': 'Gandhipuram, Coimbatore',
      'cert': 'ITI Electrical #TN-2019-441',
    },
    {
      'id': 'w_102',
      'name': 'M. Valli',
      'phone': '+91 97890 12345',
      'photo': null,
      'trades': ['Cleaner', 'Domestic Help'],
      'experience': 3,
      'area': 'RS Puram, Coimbatore',
      'cert': 'Skill India Certified Cleaner',
    },
  ];

  void _approveWorker(int index) {
    final name = _pendingWorkers[index]['name'];
    setState(() {
      _pendingWorkers.removeAt(index);
    });
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('Worker "$name" has been APPROVED and activated!'),
        backgroundColor: AppColors.successGreen,
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  void _rejectWorker(int index) {
    final name = _pendingWorkers[index]['name'];
    setState(() {
      _pendingWorkers.removeAt(index);
    });
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('Worker "$name" application rejected.'),
        backgroundColor: AppColors.errorRed,
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final user = auth.currentUser;

    return Scaffold(
      backgroundColor: AppColors.backgroundCream,
      appBar: AppBar(
        backgroundColor: AppColors.navyText,
        elevation: 0,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Sakthi Seva Governance',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: Colors.white),
            ),
            Text(
              'Role: ${user?.role.name.toUpperCase() ?? "ADMIN CONSOLE"}',
              style: const TextStyle(fontSize: 11, color: AppColors.primaryOrangeLight),
            ),
          ],
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.logout_rounded, color: Colors.white),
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
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Admin Metrics Summary
            Row(
              children: [
                _buildStatCard('Pending', '${_pendingWorkers.length}', AppColors.warningAmber),
                const SizedBox(width: 10),
                _buildStatCard('Active Gigs', '142', AppColors.primaryGreen),
                const SizedBox(width: 10),
                _buildStatCard('Welfare Paid', '₹4.2L', AppColors.primaryOrange),
              ],
            ),
            const SizedBox(height: 24),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'Worker Approval Queue',
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: AppColors.navyText),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFFFBEB),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    '${_pendingWorkers.length} Pending Review',
                    style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: AppColors.warningAmber),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
            if (_pendingWorkers.isEmpty)
              Container(
                padding: const EdgeInsets.all(32),
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: AppColors.borderGrey),
                ),
                child: Column(
                  children: const [
                    Icon(Icons.check_circle_outline_rounded, size: 48, color: AppColors.primaryGreen),
                    SizedBox(height: 10),
                    Text(
                      'All worker applications verified!',
                      style: TextStyle(fontWeight: FontWeight.w700, color: AppColors.navyText),
                    ),
                  ],
                ),
              )
            else
              ListView.separated(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: _pendingWorkers.length,
                separatorBuilder: (_, __) => const SizedBox(height: 14),
                itemBuilder: (context, index) {
                  final w = _pendingWorkers[index];
                  final trades = (w['trades'] as List<String>).join(', ');

                  return Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: AppColors.borderGrey),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.center,
                          children: [
                            if (w['photo'] != null) ...[
                              Container(
                                width: 44,
                                height: 44,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  border: Border.all(color: AppColors.primaryGreen, width: 1.5),
                                ),
                                child: ClipOval(
                                  child: Image.asset(
                                    w['photo'],
                                    fit: BoxFit.cover,
                                    errorBuilder: (_, __, ___) => const Icon(Icons.person, color: AppColors.primaryGreen),
                                  ),
                                ),
                              ),
                              const SizedBox(width: 10),
                            ] else ...[
                              CircleAvatar(
                                radius: 20,
                                backgroundColor: AppColors.paleGreen,
                                child: const Icon(Icons.person_outline_rounded, color: AppColors.primaryGreen),
                              ),
                              const SizedBox(width: 10),
                            ],
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    w['name'],
                                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AppColors.navyText),
                                  ),
                                  Text(
                                    w['phone'],
                                    style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: AppColors.textMuted),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          'Trades: $trades • ${w['experience']} yrs experience',
                          style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: AppColors.primaryGreen),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Service Area: ${w['area']}',
                          style: const TextStyle(fontSize: 12, color: AppColors.navyTextMuted),
                        ),
                        if (w['cert'] != null) ...[
                          const SizedBox(height: 2),
                          Text(
                            'Certification: ${w['cert']}',
                            style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted),
                          ),
                        ],
                        const SizedBox(height: 14),
                        Row(
                          children: [
                            Expanded(
                              child: OutlinedButton(
                                onPressed: () => _rejectWorker(index),
                                style: OutlinedButton.styleFrom(
                                  foregroundColor: AppColors.errorRed,
                                  side: const BorderSide(color: AppColors.errorRed),
                                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
                                ),
                                child: const Text('Reject'),
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: ElevatedButton(
                                onPressed: () => _approveWorker(index),
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: AppColors.primaryGreen,
                                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
                                ),
                                child: const Text('Approve & Activate', style: TextStyle(color: Colors.white)),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  );
                },
              ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatCard(String label, String value, Color color) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.borderGrey),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: const TextStyle(fontSize: 11, color: AppColors.textMuted)),
            const SizedBox(height: 4),
            Text(value, style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: color)),
          ],
        ),
      ),
    );
  }
}
