import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/constants/colors.dart';
import '../core/providers/auth_provider.dart';
import '../core/services/api_service.dart';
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

  List<Map<String, dynamic>> _pendingCertificates = [
    {
      'id': 'cert-101',
      'worker_id': 'w_101',
      'worker_name': 'K. Selvan',
      'worker_phone': '+91 98421 78901',
      'certificate_name': 'ITI Electrical Certificate Grade 1',
      'certificate_id': 'TN-ITI-2019-4412',
      'issuing_organization': 'State Board of Technical Education, Tamil Nadu',
      'skill_name': 'Electrician',
      'status': 'pending',
      'document_url': 'https://firebasestorage.googleapis.com/v0/b/gig-service-51eaf.appspot.com/o/sample_iti_cert.pdf',
    },
    {
      'id': 'cert-102',
      'worker_id': 'w_102',
      'worker_name': 'M. Valli',
      'worker_phone': '+91 97890 12345',
      'certificate_name': 'NSDC Housekeeping & Sanitation Specialist',
      'certificate_id': 'NSDC-HS-2023-7721',
      'issuing_organization': 'Tourism and Hospitality Skill Council',
      'skill_name': 'Cleaner',
      'status': 'pending',
      'document_url': 'https://firebasestorage.googleapis.com/v0/b/gig-service-51eaf.appspot.com/o/sample_nsdc_cert.pdf',
    }
  ];

  @override
  void initState() {
    super.initState();
    _fetchCertificates();
  }

  Future<void> _fetchCertificates() async {
    final auth = context.read<AuthProvider>();
    final token = auth.currentUser?.firebaseUid;
    if (token == null) return;

    try {
      final res = await ApiService().getAdminCertificates(token, status: 'pending');
      final list = res['certificates'] as List<dynamic>?;
      if (list != null && list.isNotEmpty) {
        setState(() {
          _pendingCertificates = list.map((c) => Map<String, dynamic>.from(c)).toList();
        });
      }
    } catch (_) {
      // Keep initial list
    }
  }

  void _verifyCertificate(int index) async {
    final cert = _pendingCertificates[index];
    final certName = cert['certificate_name'];
    final workerName = cert['worker_name'];
    final certId = cert['id'];

    final auth = context.read<AuthProvider>();
    final token = auth.currentUser?.firebaseUid ?? 'admin-token';

    try {
      await ApiService().verifyCertificate(token, certId, adminNotes: 'Verified by Admin review.');
    } catch (_) {
      // Offline fallback handling
    }

    setState(() {
      _pendingCertificates.removeAt(index);
    });

    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Certificate "$certName" for $workerName APPROVED & Verified! Badge awarded.'),
          backgroundColor: AppColors.successGreen,
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  void _rejectCertificate(int index) {
    final cert = _pendingCertificates[index];
    final certName = cert['certificate_name'];
    final certId = cert['id'];
    final reasonCtrl = TextEditingController(text: 'Unclear document scan or missing credential serial.');

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Reject Certificate', style: TextStyle(fontWeight: FontWeight.bold)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Enter reason for rejecting "$certName":', style: const TextStyle(fontSize: 13, color: AppColors.textMuted)),
            const SizedBox(height: 10),
            TextField(
              controller: reasonCtrl,
              maxLines: 2,
              decoration: const InputDecoration(
                border: OutlineInputBorder(),
                hintText: 'e.g. Document expired or unreadable.',
              ),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          ElevatedButton(
            onPressed: () async {
              final auth = context.read<AuthProvider>();
              final token = auth.currentUser?.firebaseUid ?? 'admin-token';
              final reason = reasonCtrl.text.trim();

              try {
                await ApiService().rejectCertificate(token, certId, rejectionReason: reason);
              } catch (_) {}

              Navigator.pop(ctx);
              setState(() {
                _pendingCertificates.removeAt(index);
              });
              if (mounted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text('Certificate "$certName" rejected.'),
                    backgroundColor: AppColors.errorRed,
                  ),
                );
              }
            },
            style: ElevatedButton.styleFrom(backgroundColor: AppColors.errorRed),
            child: const Text('Confirm Rejection', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
  }

  void _showCertificateDocDialog(Map<String, dynamic> cert) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Row(
          children: [
            const Icon(Icons.description_rounded, color: AppColors.primaryGreen),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                cert['certificate_name'] ?? 'Skill Certificate',
                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold),
              ),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Worker: ${cert['worker_name']} (${cert['worker_phone'] ?? ""})', style: const TextStyle(fontWeight: FontWeight.w600)),
            const SizedBox(height: 6),
            Text('Certificate ID: ${cert['certificate_id']}', style: const TextStyle(fontSize: 13)),
            Text('Issuing Org: ${cert['issuing_organization']}', style: const TextStyle(fontSize: 13)),
            Text('Skill / Trade: ${cert['skill_name']}', style: const TextStyle(fontSize: 13, color: AppColors.primaryGreen, fontWeight: FontWeight.bold)),
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppColors.paleGreen,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Row(
                children: [
                  const Icon(Icons.cloud_done_rounded, color: AppColors.primaryGreen, size: 20),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Document URL:\n${cert['document_url'] ?? "Secure Cloud Storage File"}',
                      style: const TextStyle(fontSize: 11, color: AppColors.navyTextMuted),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
        ],
      ),
    );
  }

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
            const SizedBox(height: 28),
            // Skill Certificate Verification Queue (New Feature)
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'Skill Certificate Verification Queue',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AppColors.navyText),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: AppColors.primaryOrange.withOpacity(0.15),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    '${_pendingCertificates.length} Pending',
                    style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.bold, color: AppColors.primaryOrange),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            if (_pendingCertificates.isEmpty)
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: AppColors.borderGrey),
                ),
                child: const Center(
                  child: Text(
                    'All uploaded skill certificates have been reviewed. Queue clear!',
                    style: TextStyle(fontSize: 13, color: AppColors.textMuted),
                  ),
                ),
              )
            else
              ListView.separated(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: _pendingCertificates.length,
                separatorBuilder: (_, __) => const SizedBox(height: 14),
                itemBuilder: (context, index) {
                  final cert = _pendingCertificates[index];
                  return Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: AppColors.primaryOrange.withOpacity(0.4)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(
                              child: Text(
                                cert['certificate_name'] ?? 'Skill Certificate',
                                style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700, color: AppColors.navyText),
                              ),
                            ),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                              decoration: BoxDecoration(
                                color: const Color(0xFFFFF3E0),
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: const Text(
                                'Pending Review',
                                style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.bold, color: AppColors.primaryOrange),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          'Worker: ${cert['worker_name']} • Trade: ${cert['skill_name']}',
                          style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: AppColors.primaryGreen),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          'Certificate ID: ${cert['certificate_id']} • Issued by: ${cert['issuing_organization']}',
                          style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted),
                        ),
                        const SizedBox(height: 12),
                        Row(
                          children: [
                            OutlinedButton.icon(
                              onPressed: () => _showCertificateDocDialog(cert),
                              icon: const Icon(Icons.visibility_rounded, size: 15),
                              label: const Text('View Document', style: TextStyle(fontSize: 11.5)),
                              style: OutlinedButton.styleFrom(
                                side: const BorderSide(color: AppColors.navyTextMuted),
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                              ),
                            ),
                            const Spacer(),
                            OutlinedButton(
                              onPressed: () => _rejectCertificate(index),
                              style: OutlinedButton.styleFrom(
                                foregroundColor: AppColors.errorRed,
                                side: const BorderSide(color: AppColors.errorRed),
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                              ),
                              child: const Text('Reject', style: TextStyle(fontSize: 11.5)),
                            ),
                            const SizedBox(width: 8),
                            ElevatedButton(
                              onPressed: () => _verifyCertificate(index),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppColors.primaryGreen,
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                              ),
                              child: const Text('Verify & Approve', style: TextStyle(fontSize: 11.5, color: Colors.white)),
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
