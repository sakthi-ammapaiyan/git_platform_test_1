import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/constants/colors.dart';
import '../core/providers/auth_provider.dart';
import '../core/services/api_service.dart';
import 'welcome_screen.dart';

class WorkerDashboardScreen extends StatefulWidget {
  const WorkerDashboardScreen({super.key});

  @override
  State<WorkerDashboardScreen> createState() => _WorkerDashboardScreenState();
}

class _WorkerDashboardScreenState extends State<WorkerDashboardScreen> {
  bool _isOnline = true;
  bool _isLoadingCerts = false;
  List<Map<String, dynamic>> _certificates = [
    {
      'id': 'cert-demo-1',
      'certificate_name': 'NSDC Electrical Wireman Level 4',
      'certificate_id': 'CERT-TN-EL-2024-8891',
      'issuing_organization': 'National Skill Development Corporation',
      'skill_name': 'Electrician',
      'status': 'verified',
      'verification_date': '2024-11-20',
      'document_url': 'https://firebasestorage.googleapis.com/v0/b/gig-service-51eaf.appspot.com/o/worker_cert_demo.pdf',
    }
  ];

  @override
  void initState() {
    super.initState();
    _loadCertificates();
  }

  Future<void> _loadCertificates() async {
    final auth = context.read<AuthProvider>();
    final token = auth.currentUser?.firebaseUid;
    if (token == null) return;

    setState(() => _isLoadingCerts = true);
    try {
      final res = await ApiService().getMyCertificates(token);
      final certsList = res['certificates'] as List<dynamic>?;
      if (certsList != null) {
        setState(() {
          _certificates = certsList.map((c) => Map<String, dynamic>.from(c)).toList();
        });
      }
    } catch (_) {
      // Keep local fallback list
    } finally {
      if (mounted) setState(() => _isLoadingCerts = false);
    }
  }

  void _showUploadCertificateDialog() {
    final certNameCtrl = TextEditingController();
    final certIdCtrl = TextEditingController();
    final issuingOrgCtrl = TextEditingController();
    final skillCtrl = TextEditingController(text: 'Electrician');
    bool isSubmitting = false;

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          title: Row(
            children: const [
              Icon(Icons.workspace_premium_rounded, color: AppColors.primaryGreen, size: 28),
              SizedBox(width: 8),
              Text('Upload Skill Certificate', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
            ],
          ),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Upload your vocational or trade certificate. Admin verification awards your profile a Verified Badge.',
                  style: TextStyle(fontSize: 12, color: AppColors.textMuted),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: certNameCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Certificate Name *',
                    hintText: 'e.g. Master Electrician Grade 1',
                    border: OutlineInputBorder(),
                    isDense: true,
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: certIdCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Certificate ID / Number *',
                    hintText: 'e.g. CERT-TN-2024-998',
                    border: OutlineInputBorder(),
                    isDense: true,
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: issuingOrgCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Issuing Organization *',
                    hintText: 'e.g. NSDC / State Technical Board',
                    border: OutlineInputBorder(),
                    isDense: true,
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: skillCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Skill Category *',
                    hintText: 'e.g. Electrician, Plumber, Painter',
                    border: OutlineInputBorder(),
                    isDense: true,
                  ),
                ),
                const SizedBox(height: 14),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: AppColors.paleGreen,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: AppColors.primaryGreen.withOpacity(0.3)),
                  ),
                  child: Row(
                    children: const [
                      Icon(Icons.attach_file_rounded, color: AppColors.primaryGreen),
                      SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'Document format: PDF, PNG, JPG (Max 10MB)',
                          style: TextStyle(fontSize: 11, color: AppColors.navyTextMuted),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: isSubmitting
                  ? null
                  : () async {
                      if (certNameCtrl.text.trim().isEmpty ||
                          certIdCtrl.text.trim().isEmpty ||
                          issuingOrgCtrl.text.trim().isEmpty ||
                          skillCtrl.text.trim().isEmpty) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(content: Text('Please fill all required certificate fields.')),
                        );
                        return;
                      }

                      setDialogState(() => isSubmitting = true);
                      final auth = context.read<AuthProvider>();
                      final token = auth.currentUser?.firebaseUid ?? 'worker-test-token';

                      try {
                        await ApiService().uploadCertificate(
                          firebaseToken: token,
                          certificateName: certNameCtrl.text.trim(),
                          certificateId: certIdCtrl.text.trim(),
                          issuingOrganization: issuingOrgCtrl.text.trim(),
                          skillName: skillCtrl.text.trim(),
                          filename: '${certNameCtrl.text.trim().replaceAll(" ", "_")}.pdf',
                        );
                        if (mounted) {
                          Navigator.pop(ctx);
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(
                              content: Text('Certificate submitted successfully! Awaiting Admin verification.'),
                              backgroundColor: AppColors.successGreen,
                            ),
                          );
                          _loadCertificates();
                        }
                      } catch (e) {
                        setDialogState(() => isSubmitting = false);
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text('Upload failed: $e'), backgroundColor: AppColors.errorRed),
                        );
                      }
                    },
              style: ElevatedButton.styleFrom(backgroundColor: AppColors.primaryGreen),
              child: isSubmitting
                  ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                  : const Text('Submit for Verification', style: TextStyle(color: Colors.white)),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatusBadge(String status) {
    Color bg;
    Color fg;
    String label;
    IconData icon;

    switch (status.toLowerCase()) {
      case 'verified':
        bg = const Color(0xFFE8F5E9);
        fg = const Color(0xFF2E7D32);
        label = 'Verified';
        icon = Icons.verified_rounded;
        break;
      case 'rejected':
        bg = const Color(0xFFFFEBEE);
        fg = const Color(0xFFC62828);
        label = 'Rejected';
        icon = Icons.cancel_rounded;
        break;
      default:
        bg = const Color(0xFFFFF3E0);
        fg = const Color(0xFFE65100);
        label = 'Pending Review';
        icon = Icons.hourglass_top_rounded;
        break;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(12)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14, color: fg),
          const SizedBox(width: 4),
          Text(label, style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: fg)),
        ],
      ),
    );
  }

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
            const SizedBox(height: 20),
            // Skill Certificates & Verification System Section
            Container(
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
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: const [
                          Icon(Icons.verified_user_rounded, color: AppColors.primaryGreen, size: 22),
                          SizedBox(width: 8),
                          Text(
                            'Skill Certificates',
                            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: AppColors.navyText),
                          ),
                        ],
                      ),
                      ElevatedButton.icon(
                        onPressed: _showUploadCertificateDialog,
                        icon: const Icon(Icons.upload_file_rounded, size: 16, color: Colors.white),
                        label: const Text('Add Certificate', style: TextStyle(fontSize: 12, color: Colors.white)),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primaryGreen,
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  const Text(
                    'Upload your skill certifications for administrator verification to receive the Verified Badge.',
                    style: TextStyle(fontSize: 11.5, color: AppColors.textMuted),
                  ),
                  const SizedBox(height: 12),
                  if (_isLoadingCerts)
                    const Center(child: Padding(padding: EdgeInsets.all(16), child: CircularProgressIndicator(strokeWidth: 2)))
                  else if (_certificates.isEmpty)
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: AppColors.backgroundCream,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: const Center(
                        child: Text(
                          'No skill certificates uploaded yet. Tap "Add Certificate" to upload.',
                          style: TextStyle(fontSize: 12, color: AppColors.textMuted),
                        ),
                      ),
                    )
                  else
                    ..._certificates.map((cert) => Container(
                          margin: const EdgeInsets.only(bottom: 10),
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: const Color(0xFFF9FAFB),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: const Color(0xFFE5E7EB)),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          cert['certificate_name'] ?? 'Skill Certificate',
                                          style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: AppColors.navyText),
                                        ),
                                        const SizedBox(height: 2),
                                        Text(
                                          'ID: ${cert['certificate_id']} • ${cert['skill_name']}',
                                          style: const TextStyle(fontSize: 11.5, color: AppColors.primaryGreen, fontWeight: FontWeight.w600),
                                        ),
                                        Text(
                                          'Issued by: ${cert['issuing_organization']}',
                                          style: const TextStyle(fontSize: 11, color: AppColors.textMuted),
                                        ),
                                      ],
                                    ),
                                  ),
                                  _buildStatusBadge(cert['status'] ?? 'pending'),
                                ],
                              ),
                              if (cert['rejection_reason'] != null && cert['status'] == 'rejected') ...[
                                const SizedBox(height: 6),
                                Container(
                                  padding: const EdgeInsets.all(8),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFFFFEBEE),
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: Text(
                                    'Reason: ${cert['rejection_reason']}',
                                    style: const TextStyle(fontSize: 11, color: AppColors.errorRed),
                                  ),
                                ),
                              ],
                            ],
                          ),
                        )),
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
