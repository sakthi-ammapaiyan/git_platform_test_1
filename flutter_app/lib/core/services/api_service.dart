import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import '../../models/user_model.dart';

class ApiService {
  // Use 10.0.2.2 for Android Emulator, localhost for iOS/Web, or custom environment URL
  static const String baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:8000',
  );

  Map<String, String> _headers(String token) => {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      };

  /// Verify Firebase session with FastAPI backend and retrieve registered profile
  Future<UserModel?> checkProfile(String firebaseToken) async {
    try {
      final response = await http.get(
        Uri.parse('$baseUrl/api/auth/me'),
        headers: _headers(firebaseToken),
      ).timeout(const Duration(seconds: 10));

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        return UserModel.fromJson(data);
      } else if (response.statusCode == 404) {
        // User is authenticated via Firebase Phone Auth but not yet registered in PostgreSQL
        return null;
      } else {
        throw HttpException('Server error: ${response.statusCode} - ${response.body}');
      }
    } catch (e) {
      // Re-throw or return null depending on context
      rethrow;
    }
  }

  /// Register customer profile in PostgreSQL
  Future<UserModel> registerCustomer({
    required String firebaseToken,
    required String fullName,
    String? email,
    required String address,
    required String city,
    double? latitude,
    double? longitude,
  }) async {
    final payload = {
      'full_name': fullName,
      'email': email,
      'address': address,
      'city': city,
      'latitude': latitude,
      'longitude': longitude,
    };

    final response = await http.post(
      Uri.parse('$baseUrl/api/auth/register-customer'),
      headers: _headers(firebaseToken),
      body: jsonEncode(payload),
    ).timeout(const Duration(seconds: 15));

    if (response.statusCode == 200 || response.statusCode == 201) {
      final data = jsonDecode(response.body);
      return UserModel.fromJson(data);
    } else {
      final error = jsonDecode(response.body);
      throw HttpException(error['detail'] ?? 'Customer registration failed');
    }
  }

  /// Register worker profile in PostgreSQL
  Future<UserModel> registerWorker({
    required String firebaseToken,
    required String fullName,
    required List<String> serviceCategories,
    required String skillsDescription,
    required int experienceYears,
    required String serviceArea,
    String? certificateDetails,
    String? profilePhotoUrl,
  }) async {
    final payload = {
      'full_name': fullName,
      'service_categories': serviceCategories,
      'skills_description': skillsDescription,
      'experience_years': experienceYears,
      'service_area': serviceArea,
      'certificate_details': certificateDetails,
      'profile_photo_url': profilePhotoUrl,
    };

    final response = await http.post(
      Uri.parse('$baseUrl/api/auth/register-worker'),
      headers: _headers(firebaseToken),
      body: jsonEncode(payload),
    ).timeout(const Duration(seconds: 15));

    if (response.statusCode == 200 || response.statusCode == 201) {
      final data = jsonDecode(response.body);
      return UserModel.fromJson(data);
    } else {
      final error = jsonDecode(response.body);
      throw HttpException(error['detail'] ?? 'Worker registration failed');
    }
  }

  /// Refresh worker verification status
  Future<VerificationStatus> getWorkerStatus(String firebaseToken) async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/workers/status'),
      headers: _headers(firebaseToken),
    ).timeout(const Duration(seconds: 10));

    if (response.statusCode == 200) {
      final data = jsonDecode(response.body);
      return VerificationStatus.fromString(data['status']);
    } else {
      throw HttpException('Failed to load worker status');
    }
  }
}
