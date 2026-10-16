import 'package:flutter/material.dart';

/// Design tokens and harmonious color palette for Sakthi Seva
class AppColors {
  // Brand Accents
  static const Color primaryOrange = Color(0xFFFF6500);
  static const Color primaryOrangeDark = Color(0xFFE05600);
  static const Color primaryOrangeLight = Color(0xFFFF8738);
  
  static const Color primaryGreen = Color(0xFF087443);
  static const Color primaryGreenLight = Color(0xFF139B5C);
  static const Color paleGreen = Color(0xFFEEF7EF);

  // Neutral & Surfaces
  static const Color navyText = Color(0xFF102D52);
  static const Color navyTextMuted = Color(0xFF334E68);
  static const Color backgroundCream = Color(0xFFFFF9F0);
  static const Color surfaceWhite = Color(0xFFFFFFFF);
  static const Color lightGreyBg = Color(0xFFF8FAFC);
  static const Color borderGrey = Color(0xFFE2E8F0);
  static const Color textMuted = Color(0xFF64748B);

  // Status Colors
  static const Color errorRed = Color(0xFFDC2626);
  static const Color errorRedBg = Color(0xFFFEF2F2);
  static const Color successGreen = Color(0xFF16A34A);
  static const Color successGreenBg = Color(0xFFF0FDF4);
  static const Color warningAmber = Color(0xFFD97706);
  static const Color warningAmberBg = Color(0xFFFFFBEB);

  // Service Category Colors
  static const Color serviceElectrician = Color(0xFFFF7A00);
  static const Color servicePlumber = Color(0xFF2563EB);
  static const Color serviceCarpenter = Color(0xFF8D6E63);
  static const Color servicePainter = Color(0xFF00A896);
  static const Color serviceCleaner = Color(0xFF059669);
  static const Color serviceDomesticHelp = Color(0xFFDB2777);
  static const Color serviceCaregiver = Color(0xFFE11D48);
  static const Color serviceDriver = Color(0xFFEA580C);
  static const Color serviceGardener = Color(0xFF16A34A);
  static const Color serviceTechnician = Color(0xFF4F46E5);

  // Gradient
  static const LinearGradient orangeGradient = LinearGradient(
    colors: [Color(0xFFFF7A00), Color(0xFFFF5200)],
    begin: Alignment.centerLeft,
    end: Alignment.centerRight,
  );
}
