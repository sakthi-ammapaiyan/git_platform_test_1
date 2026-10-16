import 'package:flutter/material.dart';
import '../core/constants/colors.dart';

class AppHeader extends StatelessWidget {
  final bool showBackButton;
  final VoidCallback? onBack;
  final bool compact;

  const AppHeader({
    super.key,
    this.showBackButton = false,
    this.onBack,
    this.compact = false,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        if (showBackButton)
          Align(
            alignment: Alignment.centerLeft,
            child: IconButton(
              icon: Container(
                padding: const EdgeInsets.all(6),
                decoration: BoxDecoration(
                  color: AppColors.surfaceWhite,
                  shape: BoxShape.circle,
                  border: Border.all(color: AppColors.borderGrey),
                ),
                child: const Icon(Icons.arrow_back_ios_new_rounded, size: 16, color: AppColors.navyText),
              ),
              onPressed: onBack ?? () => Navigator.maybePop(context),
            ),
          ),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: EdgeInsets.all(compact ? 6 : 8),
              decoration: BoxDecoration(
                color: AppColors.paleGreen,
                shape: BoxShape.circle,
                border: Border.all(color: AppColors.primaryGreen.withOpacity(0.2)),
              ),
              child: Icon(
                Icons.wb_sunny_rounded,
                color: AppColors.primaryOrange,
                size: compact ? 22 : 28,
              ),
            ),
            const SizedBox(width: 10),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Sakthi Seva',
                  style: TextStyle(
                    fontSize: compact ? 20 : 24,
                    fontWeight: FontWeight.w800,
                    color: AppColors.primaryGreen,
                    letterSpacing: -0.3,
                  ),
                ),
                Text(
                  'Cooperative Gig Services Platform',
                  style: TextStyle(
                    fontSize: compact ? 10 : 11,
                    fontWeight: FontWeight.w600,
                    color: AppColors.navyText,
                  ),
                ),
              ],
            ),
          ],
        ),
        if (!compact) ...[
          const SizedBox(height: 6),
          const Text(
            'Skilled People | Trusted Services | Stronger Communities',
            style: TextStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w500,
              color: AppColors.textMuted,
            ),
          ),
        ],
      ],
    );
  }
}
