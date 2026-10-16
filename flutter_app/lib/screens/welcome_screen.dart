import 'package:flutter/material.dart';
import '../core/constants/colors.dart';
import '../widgets/app_header.dart';
import '../widgets/custom_button.dart';
import 'mobile_login_screen.dart';

class WelcomeScreen extends StatelessWidget {
  const WelcomeScreen({super.key});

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
