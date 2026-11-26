import 'package:flutter/material.dart';
import '../core/constants/colors.dart';
import '../widgets/app_header.dart';
import '../widgets/custom_button.dart';
import 'mobile_login_screen.dart';

class WelcomeScreen extends StatefulWidget {
  const WelcomeScreen({super.key});

  @override
  State<WelcomeScreen> createState() => _WelcomeScreenState();
}

class _WelcomeScreenState extends State<WelcomeScreen> {
  int _selectedCategoryIndex = 0; // 0: Features, 1: Safety, 2: Support & Help
  int? _selectedCardIndex;
  Color _activeThemeColor = const Color(0xFF2563EB); // Dynamic click color

  final List<Color> _paletteColors = const [
    Color(0xFF2563EB), // Blue
    Color(0xFF059669), // Emerald
    Color(0xFF7C3AED), // Purple
    Color(0xFFD97706), // Amber
    Color(0xFFDC2626), // Rose
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.backgroundCream,
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 20.0, vertical: 12.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const AppHeader(),
              const SizedBox(height: 16),
              _buildHeroSection(),
              const SizedBox(height: 16),
              _buildServicesCard(),
              const SizedBox(height: 16),
              _buildBenefitsCard(),
              const SizedBox(height: 16),
              _buildFeaturesSafetySupportSection(),
              const SizedBox(height: 20),
              CustomPrimaryButton(
                text: 'Get Started  →',
                onPressed: () => Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const MobileLoginScreen()),
                ),
              ),
              const SizedBox(height: 10),
              CustomOutlineButton(
                text: 'Login',
                onPressed: () => Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const MobileLoginScreen()),
                ),
              ),
              const SizedBox(height: 12),
              _buildGestureIndicator(),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHeroSection() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFFFFF2DF),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFFFFE0B2), width: 1),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Expanded(
            flex: 6,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: const [
                Text(
                  'Your Home.\nOur Cooperative\nWorkforce.',
                  style: TextStyle(
                    fontSize: 18,
                    height: 1.25,
                    fontWeight: FontWeight.w800,
                    color: AppColors.navyText,
                  ),
                ),
                SizedBox(height: 8),
                Text(
                  'Book trusted and verified workers for your household and community services.',
                  style: TextStyle(
                    fontSize: 11.5,
                    height: 1.35,
                    color: AppColors.navyTextMuted,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            flex: 4,
            child: Container(
              height: 120,
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.primaryGreen.withOpacity(0.3), width: 1.5),
                boxShadow: [
                  BoxShadow(
                    color: AppColors.primaryGreen.withOpacity(0.08),
                    blurRadius: 10,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(14),
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    Image.asset(
                      'assets/images/sakthi_profile.jpg',
                      fit: BoxFit.cover,
                      alignment: Alignment.topCenter,
                      errorBuilder: (_, __, ___) => const Center(
                        child: Icon(Icons.person, size: 48, color: AppColors.primaryGreen),
                      ),
                    ),
                    Positioned(
                      bottom: 0,
                      left: 0,
                      right: 0,
                      child: Container(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        color: AppColors.primaryGreen.withOpacity(0.85),
                        child: const Text(
                          'M. Sakthi • Verified',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 9.5,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildServicesCard() {
    final services = [
      {'title': 'Electrician', 'icon': Icons.bolt_rounded, 'color': AppColors.serviceElectrician},
      {'title': 'Plumber', 'icon': Icons.build_rounded, 'color': AppColors.servicePlumber},
      {'title': 'Carpenter', 'icon': Icons.carpenter_rounded, 'color': AppColors.serviceCarpenter},
      {'title': 'Painter', 'icon': Icons.format_paint_rounded, 'color': AppColors.servicePainter},
      {'title': 'Cleaner', 'icon': Icons.cleaning_services_rounded, 'color': AppColors.serviceCleaner},
      {'title': 'Domestic Help', 'icon': Icons.room_service_rounded, 'color': AppColors.serviceDomesticHelp},
      {'title': 'Caregiver', 'icon': Icons.volunteer_activism_rounded, 'color': AppColors.serviceCaregiver},
      {'title': 'Driver', 'icon': Icons.directions_car_rounded, 'color': AppColors.serviceDriver},
      {'title': 'Gardener', 'icon': Icons.yard_rounded, 'color': AppColors.serviceGardener},
      {'title': 'Technician', 'icon': Icons.settings_suggest_rounded, 'color': AppColors.serviceTechnician},
    ];

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surfaceWhite,
        borderRadius: BorderRadius.circular(18),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.03),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Our Services',
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w700,
              color: AppColors.navyText,
            ),
          ),
          const SizedBox(height: 14),
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: services.length,
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 5,
              mainAxisSpacing: 10,
              crossAxisSpacing: 6,
              childAspectRatio: 0.72,
            ),
            itemBuilder: (context, index) {
              final item = services[index];
              return Column(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: item['color'] as Color,
                      shape: BoxShape.circle,
                    ),
                    child: Icon(item['icon'] as IconData, color: Colors.white, size: 22),
                  ),
                  const SizedBox(height: 5),
                  Text(
                    item['title'] as String,
                    textAlign: TextAlign.center,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 9.5,
                      fontWeight: FontWeight.w600,
                      color: AppColors.navyText,
                      height: 1.15,
                    ),
                  ),
                ],
              );
            },
          ),
        ],
      ),
    );
  }

  Widget _buildBenefitsCard() {
    final benefits = [
      {'title': 'Verified\nWorkers', 'icon': Icons.verified_user_outlined},
      {'title': 'Fair Wages\n& Insurance', 'icon': Icons.handshake_outlined},
      {'title': 'Location Based\nMatching', 'icon': Icons.near_me_outlined},
      {'title': 'Ratings &\nFeedback', 'icon': Icons.star_border_rounded},
    ];

    return Container(
      padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 8),
      decoration: BoxDecoration(
        color: AppColors.paleGreen,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.primaryGreen.withOpacity(0.15)),
      ),
      child: Row(
        children: benefits.map((b) {
          return Expanded(
            child: Column(
              children: [
                Icon(b['icon'] as IconData, color: AppColors.primaryGreen, size: 24),
                const SizedBox(height: 6),
                Text(
                  b['title'] as String,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 9.5,
                    fontWeight: FontWeight.w700,
                    color: AppColors.primaryGreen,
                    height: 1.2,
                  ),
                ),
              ],
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _buildFeaturesSafetySupportSection() {
    final categories = [
      {'title': 'Features', 'icon': Icons.bolt_rounded, 'color': const Color(0xFF2563EB)},
      {'title': 'Safety', 'icon': Icons.verified_user_rounded, 'color': const Color(0xFF059669)},
      {'title': 'Support & Help', 'icon': Icons.support_agent_rounded, 'color': const Color(0xFF7C3AED)},
    ];

    final featuresItems = [
      {'icon': Icons.flash_on_rounded, 'title': '30-Min Rapid Arrival', 'desc': 'Workers matched within 3km for immediate doorstep service.'},
      {'icon': Icons.verified_rounded, 'title': 'AI Skill Verification', 'desc': 'Automated certification and trade credential checks.'},
      {'icon': Icons.warning_amber_rounded, 'title': '24/7 Priority Emergency', 'desc': 'Immediate response for night leaks, shorts, and lockouts.'},
      {'icon': Icons.location_on_rounded, 'title': 'Live GPS Tracking', 'desc': 'Real-time arrival map updates right to your doorstep.'},
      {'icon': Icons.payments_rounded, 'title': 'Upfront Fair Pricing', 'desc': 'Zero hidden charges. Pay safely after 100% satisfaction.'},
      {'icon': Icons.published_with_changes_rounded, 'title': '30-Day Work Warranty', 'desc': 'Complete satisfaction with free senior rework guarantee.'},
    ];

    final safetyItems = [
      {'icon': Icons.local_police_rounded, 'title': 'Police Background Check', 'desc': 'Criminal record and verified permanent address check.'},
      {'icon': Icons.fingerprint_rounded, 'title': 'Biometric Aadhaar & PAN', 'desc': 'Guaranteed identity verification for all on-site workers.'},
      {'icon': Icons.lock_clock_rounded, 'title': 'Safe Start OTP Code', 'desc': 'Worker cannot start or finish jobs without your secret OTP.'},
      {'icon': Icons.health_and_safety_rounded, 'title': '₹50,000 Property Cover', 'desc': 'Protection for home fixtures during service delivery.'},
    ];

    final supportItems = [
      {'icon': Icons.phone_in_talk_rounded, 'title': '24/7 Helpline: 1800-123-4567', 'desc': 'Instant priority connection to human care supervisors.'},
      {'icon': Icons.chat_bubble_outline_rounded, 'title': 'Instant Live Agent Chat', 'desc': 'Sub-60s response for scheduling and billing questions.'},
      {'icon': Icons.confirmation_number_outlined, 'title': '2-Hr Ticket Resolution', 'desc': 'Submit support requests with full audit tracking.'},
      {'icon': Icons.gavel_rounded, 'title': 'Customer Protection Desk', 'desc': 'Neutral mediation for price or quality disputes.'},
    ];

    final currentItems = _selectedCategoryIndex == 0
        ? featuresItems
        : _selectedCategoryIndex == 1
            ? safetyItems
            : supportItems;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surfaceWhite,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: _activeThemeColor.withOpacity(0.25), width: 1.5),
        boxShadow: [
          BoxShadow(
            color: _activeThemeColor.withOpacity(0.06),
            blurRadius: 14,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Explore Platform',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w800,
                  color: _activeThemeColor,
                ),
              ),
              // Palette Dots for On-Click Color Changing
              Row(
                children: _paletteColors.map((color) {
                  final isSelected = _activeThemeColor == color;
                  return GestureDetector(
                    onTap: () {
                      setState(() {
                        _activeThemeColor = color;
                      });
                    },
                    child: Container(
                      margin: const EdgeInsets.only(left: 6),
                      width: isSelected ? 20 : 16,
                      height: isSelected ? 20 : 16,
                      decoration: BoxDecoration(
                        color: color,
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: isSelected ? Colors.black87 : Colors.white,
                          width: isSelected ? 2 : 1.5,
                        ),
                        boxShadow: [
                          if (isSelected)
                            BoxShadow(
                              color: color.withOpacity(0.4),
                              blurRadius: 6,
                              spreadRadius: 1,
                            ),
                        ],
                      ),
                    ),
                  );
                }).toList(),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Category Tab Buttons (Features, Safety, Support & Help)
          Container(
            padding: const EdgeInsets.all(4),
            decoration: BoxDecoration(
              color: AppColors.lightGreyBg,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: AppColors.borderGrey),
            ),
            child: Row(
              children: List.generate(categories.length, (index) {
                final cat = categories[index];
                final isSelected = _selectedCategoryIndex == index;
                final catColor = cat['color'] as Color;

                return Expanded(
                  child: GestureDetector(
                    onTap: () {
                      setState(() {
                        _selectedCategoryIndex = index;
                        _activeThemeColor = catColor;
                        _selectedCardIndex = null;
                      });
                    },
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 250),
                      padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
                      decoration: BoxDecoration(
                        color: isSelected ? _activeThemeColor : Colors.transparent,
                        borderRadius: BorderRadius.circular(10),
                        boxShadow: isSelected
                            ? [
                                BoxShadow(
                                  color: _activeThemeColor.withOpacity(0.3),
                                  blurRadius: 8,
                                  offset: const Offset(0, 2),
                                ),
                              ]
                            : null,
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(
                            cat['icon'] as IconData,
                            size: 15,
                            color: isSelected ? Colors.white : AppColors.navyTextMuted,
                          ),
                          const SizedBox(width: 4),
                          Flexible(
                            child: Text(
                              cat['title'] as String,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700,
                                color: isSelected ? Colors.white : AppColors.navyText,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              }),
            ),
          ),
          const SizedBox(height: 14),

          // Tap hint
          Text(
            '💡 Tap any card to highlight & change its color:',
            style: TextStyle(
              fontSize: 10,
              fontWeight: FontWeight.w600,
              color: _activeThemeColor,
            ),
          ),
          const SizedBox(height: 8),

          // Interactive Items Grid
          ListView.separated(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: currentItems.length,
            separatorBuilder: (_, __) => const SizedBox(height: 8),
            itemBuilder: (context, index) {
              final item = currentItems[index];
              final isCardSelected = _selectedCardIndex == index;

              return GestureDetector(
                onTap: () {
                  setState(() {
                    _selectedCardIndex = isCardSelected ? null : index;
                  });
                },
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 220),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: isCardSelected
                        ? _activeThemeColor.withOpacity(0.12)
                        : AppColors.lightGreyBg,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: isCardSelected
                          ? _activeThemeColor
                          : AppColors.borderGrey.withOpacity(0.8),
                      width: isCardSelected ? 1.8 : 1.0,
                    ),
                    boxShadow: isCardSelected
                        ? [
                            BoxShadow(
                              color: _activeThemeColor.withOpacity(0.2),
                              blurRadius: 10,
                              offset: const Offset(0, 3),
                            ),
                          ]
                        : null,
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: isCardSelected ? _activeThemeColor : Colors.white,
                          shape: BoxShape.circle,
                          border: Border.all(
                            color: isCardSelected
                                ? _activeThemeColor
                                : AppColors.borderGrey,
                          ),
                        ),
                        child: Icon(
                          item['icon'] as IconData,
                          size: 18,
                          color: isCardSelected ? Colors.white : _activeThemeColor,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Expanded(
                                  child: Text(
                                    item['title'] as String,
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w700,
                                      color: isCardSelected
                                          ? _activeThemeColor
                                          : AppColors.navyText,
                                    ),
                                  ),
                                ),
                                if (isCardSelected)
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                    decoration: BoxDecoration(
                                      color: _activeThemeColor,
                                      borderRadius: BorderRadius.circular(6),
                                    ),
                                    child: const Text(
                                      'ACTIVE',
                                      style: TextStyle(
                                        fontSize: 8,
                                        fontWeight: FontWeight.w800,
                                        color: Colors.white,
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                            const SizedBox(height: 3),
                            Text(
                              item['desc'] as String,
                              style: const TextStyle(
                                fontSize: 10,
                                height: 1.3,
                                color: AppColors.navyTextMuted,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        ],
      ),
    );
  }

  Widget _buildGestureIndicator() {
    return Center(
      child: Container(
        width: 120,
        height: 4,
        decoration: BoxDecoration(
          color: Colors.black26,
          borderRadius: BorderRadius.circular(2),
        ),
      ),
    );
  }
}
