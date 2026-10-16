import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/constants/colors.dart';
import '../core/providers/auth_provider.dart';
import '../widgets/app_header.dart';
import '../widgets/custom_button.dart';
import 'customer_dashboard_screen.dart';
import 'pending_verification_screen.dart';

class UserRegistrationScreen extends StatefulWidget {
  const UserRegistrationScreen({super.key});

  @override
  State<UserRegistrationScreen> createState() => _UserRegistrationScreenState();
}

class _UserRegistrationScreenState extends State<UserRegistrationScreen> {
  bool _isWorker = false;

  // Common fields
  final _fullNameController = TextEditingController();
  final _emailController = TextEditingController();
  final _addressController = TextEditingController();
  final _cityController = TextEditingController();

  // Worker specific fields
  final _skillsController = TextEditingController();
  final _certController = TextEditingController();
  final _serviceAreaController = TextEditingController();
  int _experienceYears = 2;
  final Set<String> _selectedCategories = {};

  final List<Map<String, dynamic>> _serviceCategories = [
    {'title': 'Electrician', 'icon': Icons.bolt_rounded, 'color': AppColors.serviceElectrician},
    {'title': 'Plumber', 'icon': Icons.build_rounded, 'color': AppColors.servicePlumber},
    {'title': 'Carpenter', 'icon': Icons.carpenter_rounded, 'color': AppColors.serviceCarpenter},
    {'title': 'Painter', 'icon': Icons.format_paint_rounded, 'color': AppColors.servicePainter},
    {'title': 'Cleaner', 'icon': Icons.cleaning_services_rounded, 'color': AppColors.serviceCleaner},
    {'title': 'Caregiver', 'icon': Icons.volunteer_activism_rounded, 'color': AppColors.serviceCaregiver},
    {'title': 'Driver', 'icon': Icons.directions_car_rounded, 'color': AppColors.serviceDriver},
    {'title': 'Gardener', 'icon': Icons.yard_rounded, 'color': AppColors.serviceGardener},
    {'title': 'Domestic Help', 'icon': Icons.room_service_rounded, 'color': AppColors.serviceDomesticHelp},
    {'title': 'Technician', 'icon': Icons.settings_suggest_rounded, 'color': AppColors.serviceTechnician},
  ];

  @override
  void dispose() {
    _fullNameController.dispose();
    _emailController.dispose();
    _addressController.dispose();
    _cityController.dispose();
    _skillsController.dispose();
    _certController.dispose();
    _serviceAreaController.dispose();
    super.dispose();
  }

  void _submitCustomer() async {
    final name = _fullNameController.text.trim();
    final address = _addressController.text.trim();
    final city = _cityController.text.trim();

    if (name.isEmpty) {
      _showError('Please enter your full name.');
      return;
    }
    if (address.isEmpty || city.isEmpty) {
      _showError('Please enter your address and city.');
      return;
    }

    final auth = context.read<AuthProvider>();
    final success = await auth.registerCustomer(
      fullName: name,
      email: _emailController.text.trim().isNotEmpty ? _emailController.text.trim() : null,
      address: address,
      city: city,
    );

    if (success && mounted) {
      Navigator.pushAndRemoveUntil(
        context,
        MaterialPageRoute(builder: (_) => const CustomerDashboardScreen()),
        (route) => false,
      );
    }
  }

  void _submitWorker() async {
    final name = _fullNameController.text.trim();
    final skills = _skillsController.text.trim();
    final serviceArea = _serviceAreaController.text.trim();

    if (name.isEmpty) {
      _showError('Please enter your full name.');
      return;
    }
    if (_selectedCategories.isEmpty) {
      _showError('Please select at least one service category.');
      return;
    }
    if (skills.isEmpty) {
      _showError('Please describe your practical skills.');
      return;
    }
    if (serviceArea.isEmpty) {
      _showError('Please specify your operational service area.');
      return;
    }

    final auth = context.read<AuthProvider>();
    final success = await auth.registerWorker(
      fullName: name,
      serviceCategories: _selectedCategories.toList(),
      skillsDescription: skills,
      experienceYears: _experienceYears,
      serviceArea: serviceArea,
      certificateDetails: _certController.text.trim().isNotEmpty ? _certController.text.trim() : null,
      profilePhotoUrl: 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&q=80',
    );

    if (success && mounted) {
      Navigator.pushAndRemoveUntil(
        context,
        MaterialPageRoute(builder: (_) => const PendingVerificationScreen()),
        (route) => false,
      );
    }
  }

  void _showError(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: AppColors.errorRed,
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final isSubmitting = auth.state == AuthFlowState.verifyingOtp;

    return Scaffold(
      backgroundColor: AppColors.backgroundCream,
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 24.0, vertical: 16.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const AppHeader(compact: true),
              const SizedBox(height: 24),
              // Segmented Role Selector
              Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: const Color(0xFFEFE6D8),
                  borderRadius: BorderRadius.circular(28),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: GestureDetector(
                        onTap: () => setState(() => _isWorker = false),
                        child: Container(
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          decoration: BoxDecoration(
                            color: !_isWorker ? AppColors.surfaceWhite : Colors.transparent,
                            borderRadius: BorderRadius.circular(24),
                            boxShadow: !_isWorker
                                ? [BoxShadow(color: Colors.black.withOpacity(0.06), blurRadius: 6)]
                                : [],
                          ),
                          child: Center(
                            child: Text(
                              'Customer Account',
                              style: TextStyle(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w700,
                                color: !_isWorker ? AppColors.primaryOrange : AppColors.navyTextMuted,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                    Expanded(
                      child: GestureDetector(
                        onTap: () => setState(() => _isWorker = true),
                        child: Container(
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          decoration: BoxDecoration(
                            color: _isWorker ? AppColors.surfaceWhite : Colors.transparent,
                            borderRadius: BorderRadius.circular(24),
                            boxShadow: _isWorker
                                ? [BoxShadow(color: Colors.black.withOpacity(0.06), blurRadius: 6)]
                                : [],
                          ),
                          child: Center(
                            child: Text(
                              'Service Worker',
                              style: TextStyle(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w700,
                                color: _isWorker ? AppColors.primaryGreen : AppColors.navyTextMuted,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),
              Text(
                !_isWorker ? 'Create Customer Profile' : 'Worker Onboarding',
                style: const TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.w800,
                  color: AppColors.navyText,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                !_isWorker
                    ? 'Join the community and book verified local service professionals.'
                    : 'Join the cooperative workforce with fair wages and state-wide coverage.',
                style: const TextStyle(
                  fontSize: 13.5,
                  color: AppColors.navyTextMuted,
                ),
              ),
              const SizedBox(height: 20),
              // Verified Mobile Badge
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                decoration: BoxDecoration(
                  color: AppColors.paleGreen,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.primaryGreen.withOpacity(0.25)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.check_circle_rounded, color: AppColors.primaryGreen, size: 20),
                    const SizedBox(width: 10),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Verified Mobile Number',
                          style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w600, color: AppColors.primaryGreen),
                        ),
                        Text(
                          auth.fullPhoneNumber.isNotEmpty ? auth.fullPhoneNumber : '+91 Verified Mobile',
                          style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: AppColors.navyText),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 20),
              if (!_isWorker) _buildCustomerForm() else _buildWorkerForm(),
              const SizedBox(height: 32),
              CustomPrimaryButton(
                text: !_isWorker ? 'Create Customer Account' : 'Submit for Verification',
                isLoading: isSubmitting,
                onPressed: isSubmitting ? null : (!_isWorker ? _submitCustomer : _submitWorker),
              ),
              const SizedBox(height: 16),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildCustomerForm() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _fieldLabel('Full Name *'),
        TextField(
          controller: _fullNameController,
          decoration: const InputDecoration(hintText: 'e.g. Ramesh Kannan'),
        ),
        const SizedBox(height: 16),
        _fieldLabel('Email Address (Optional)'),
        TextField(
          controller: _emailController,
          keyboardType: TextInputType.emailAddress,
          decoration: const InputDecoration(hintText: 'e.g. ramesh@example.com'),
        ),
        const SizedBox(height: 16),
        _fieldLabel('Street Address *'),
        TextField(
          controller: _addressController,
          decoration: const InputDecoration(hintText: 'Door No, Street Name, Locality'),
        ),
        const SizedBox(height: 16),
        _fieldLabel('City & District *'),
        TextField(
          controller: _cityController,
          decoration: const InputDecoration(hintText: 'e.g. Coimbatore, Tamil Nadu'),
        ),
      ],
    );
  }

  Widget _buildWorkerForm() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Profile Photo
        Center(
          child: Stack(
            children: [
              Container(
                width: 96,
                height: 96,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(color: AppColors.primaryGreen, width: 2.5),
                  boxShadow: [
                    BoxShadow(
                      color: AppColors.primaryGreen.withOpacity(0.15),
                      blurRadius: 10,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: ClipOval(
                  child: Image.asset(
                    'assets/images/sakthi_profile.jpg',
                    fit: BoxFit.cover,
                    errorBuilder: (context, error, stackTrace) => Container(
                      color: Colors.white,
                      child: const Icon(Icons.person_rounded, size: 54, color: AppColors.primaryGreen),
                    ),
                  ),
                ),
              ),
              Positioned(
                bottom: 0,
                right: 0,
                child: Container(
                  padding: const EdgeInsets.all(7),
                  decoration: const BoxDecoration(
                    color: AppColors.primaryOrange,
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(Icons.verified_rounded, size: 16, color: Colors.white),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        _fieldLabel('Full Name (as in Aadhaar/ID) *'),
        TextField(
          controller: _fullNameController,
          decoration: const InputDecoration(hintText: 'e.g. S. Murugesan'),
        ),
        const SizedBox(height: 18),
        _fieldLabel('Select Service Category (10 Cooperative Trades) *'),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: _serviceCategories.map((cat) {
            final title = cat['title'] as String;
            final isSelected = _selectedCategories.contains(title);
            return FilterChip(
              label: Text(title),
              selected: isSelected,
              onSelected: (selected) {
                setState(() {
                  if (selected) {
                    _selectedCategories.add(title);
                  } else {
                    _selectedCategories.remove(title);
                  }
                });
              },
              selectedColor: AppColors.paleGreen,
              checkmarkColor: AppColors.primaryGreen,
              labelStyle: TextStyle(
                fontSize: 12,
                fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                color: isSelected ? AppColors.primaryGreen : AppColors.navyText,
              ),
              backgroundColor: Colors.white,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(20),
                side: BorderSide(
                  color: isSelected ? AppColors.primaryGreen : AppColors.borderGrey,
                  width: isSelected ? 1.5 : 1,
                ),
              ),
            );
          }).toList(),
        ),
        const SizedBox(height: 18),
        _fieldLabel('Years of Experience: $_experienceYears years'),
        Slider(
          value: _experienceYears.toDouble(),
          min: 0,
          max: 30,
          divisions: 30,
          activeColor: AppColors.primaryOrange,
          inactiveColor: AppColors.borderGrey,
          label: '$_experienceYears yrs',
          onChanged: (val) => setState(() => _experienceYears = val.round()),
        ),
        _fieldLabel('Skills & Specializations *'),
        TextField(
          controller: _skillsController,
          maxLines: 2,
          decoration: const InputDecoration(
            hintText: 'e.g. 3-phase wiring, inverter repairs, residential switchboards',
          ),
        ),
        const SizedBox(height: 16),
        _fieldLabel('Operational Service Area / Town *'),
        TextField(
          controller: _serviceAreaController,
          decoration: const InputDecoration(hintText: 'e.g. Gandhipuram & RS Puram, Coimbatore'),
        ),
        const SizedBox(height: 16),
        _fieldLabel('Certifications / ITI / Skill Assessment'),
        TextField(
          controller: _certController,
          decoration: const InputDecoration(
            hintText: 'e.g. ITI Electrician Certificate #TN-2018-9921',
          ),
        ),
      ],
    );
  }

  Widget _fieldLabel(String label) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Text(
        label,
        style: const TextStyle(
          fontSize: 13,
          fontWeight: FontWeight.w700,
          color: AppColors.navyText,
        ),
      ),
    );
  }
}
