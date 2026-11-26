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

  /// Upload a worker skill certificate (PDF or Image)
  Future<Map<String, dynamic>> uploadCertificate({
    required String firebaseToken,
    required String certificateName,
    required String certificateId,
    required String issuingOrganization,
    required String skillName,
    String? issueDate,
    String? expiryDate,
    String? filename,
    String? fileBase64,
    String? contentType,
  }) async {
    final payload = {
      'certificate_name': certificateName,
      'certificate_id': certificateId,
      'issuing_organization': issuingOrganization,
      'skill_name': skillName,
      'issue_date': issueDate,
      'expiry_date': expiryDate,
      'filename': filename ?? 'certificate.pdf',
      'content_type': contentType ?? 'application/pdf',
      if (fileBase64 != null) 'file_base64': fileBase64,
    };

    final response = await http.post(
      Uri.parse('$baseUrl/api/certificates/upload'),
      headers: _headers(firebaseToken),
      body: jsonEncode(payload),
    ).timeout(const Duration(seconds: 20));

    if (response.statusCode == 200 || response.statusCode == 201) {
      return jsonDecode(response.body);
    } else {
      final error = jsonDecode(response.body);
      throw HttpException(error['detail'] ?? 'Certificate upload failed');
    }
  }

  /// Get currently authenticated worker's certificates
  Future<Map<String, dynamic>> getMyCertificates(String firebaseToken) async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/certificates/my-certificates'),
      headers: _headers(firebaseToken),
    ).timeout(const Duration(seconds: 10));

    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw HttpException('Failed to load certificates');
    }
  }

  /// Get public approved certificates for a worker (Customer-facing, read-only)
  Future<Map<String, dynamic>> getWorkerApprovedCertificates(String workerId, {String? token}) async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/certificates/worker/$workerId'),
      headers: token != null ? _headers(token) : {'Content-Type': 'application/json'},
    ).timeout(const Duration(seconds: 10));

    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw HttpException('Failed to load worker certificates');
    }
  }

  /// Admin list all certificates
  Future<Map<String, dynamic>> getAdminCertificates(String firebaseToken, {String? status}) async {
    var url = '$baseUrl/api/certificates/admin/all';
    if (status != null && status.isNotEmpty) {
      url += '?status=$status';
    }
    final response = await http.get(
      Uri.parse(url),
      headers: _headers(firebaseToken),
    ).timeout(const Duration(seconds: 10));

    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw HttpException('Failed to load admin certificates');
    }
  }

  /// Admin verify certificate
  Future<Map<String, dynamic>> verifyCertificate(String firebaseToken, String certificateId, {String? adminNotes}) async {
    final response = await http.put(
      Uri.parse('$baseUrl/api/certificates/admin/$certificateId/verify'),
      headers: _headers(firebaseToken),
      body: jsonEncode({'admin_notes': adminNotes}),
    ).timeout(const Duration(seconds: 10));

    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      final error = jsonDecode(response.body);
      throw HttpException(error['detail'] ?? 'Verification failed');
    }
  }

  /// Admin reject certificate
  Future<Map<String, dynamic>> rejectCertificate(String firebaseToken, String certificateId, {required String rejectionReason, String? adminNotes}) async {
    final response = await http.put(
      Uri.parse('$baseUrl/api/certificates/admin/$certificateId/reject'),
      headers: _headers(firebaseToken),
      body: jsonEncode({
        'rejection_reason': rejectionReason,
        'admin_notes': adminNotes,
      }),
    ).timeout(const Duration(seconds: 10));

    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      final error = jsonDecode(response.body);
      throw HttpException(error['detail'] ?? 'Rejection failed');
    }
  }
}
