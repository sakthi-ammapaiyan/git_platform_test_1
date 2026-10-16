enum UserRole {
  customer,
  worker,
  admin,
  helpline;

  static UserRole fromString(String? role) {
    switch (role?.toLowerCase()) {
      case 'worker':
        return UserRole.worker;
      case 'admin':
        return UserRole.admin;
      case 'helpline':
        return UserRole.helpline;
      case 'customer':
      default:
        return UserRole.customer;
    }
  }

  String toDbString() => name;
}

enum VerificationStatus {
  pending,
  approved,
  rejected;

  static VerificationStatus fromString(String? status) {
    switch (status?.toLowerCase()) {
      case 'approved':
        return VerificationStatus.approved;
      case 'rejected':
        return VerificationStatus.rejected;
      case 'pending':
      default:
        return VerificationStatus.pending;
    }
  }

  String toDbString() => name;
}

class CustomerProfile {
  final String? address;
  final String? city;
  final double? latitude;
  final double? longitude;

  CustomerProfile({
    this.address,
    this.city,
    this.latitude,
    this.longitude,
  });

  factory CustomerProfile.fromJson(Map<String, dynamic> json) {
    return CustomerProfile(
      address: json['address'] as String?,
      city: json['city'] as String?,
      latitude: (json['latitude'] as num?)?.toDouble(),
      longitude: (json['longitude'] as num?)?.toDouble(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'address': address,
      'city': city,
      'latitude': latitude,
      'longitude': longitude,
    };
  }
}

class WorkerProfile {
  final List<String> serviceCategories;
  final String? skillsDescription;
  final int experienceYears;
  final String? serviceArea;
  final String? certificateDetails;
  final String? profilePhotoUrl;
  final VerificationStatus verificationStatus;
  final DateTime? reviewedAt;
  final String? rejectionReason;

  WorkerProfile({
    required this.serviceCategories,
    this.skillsDescription,
    this.experienceYears = 0,
    this.serviceArea,
    this.certificateDetails,
    this.profilePhotoUrl,
    this.verificationStatus = VerificationStatus.pending,
    this.reviewedAt,
    this.rejectionReason,
  });

  factory WorkerProfile.fromJson(Map<String, dynamic> json) {
    return WorkerProfile(
      serviceCategories: (json['service_categories'] as List<dynamic>?)
              ?.map((e) => e.toString())
              .toList() ??
          [],
      skillsDescription: json['skills_description'] as String?,
      experienceYears: json['experience_years'] as int? ?? 0,
      serviceArea: json['service_area'] as String?,
      certificateDetails: json['certificate_details'] as String?,
      profilePhotoUrl: json['profile_photo_url'] as String?,
      verificationStatus:
          VerificationStatus.fromString(json['verification_status'] as String?),
      reviewedAt: json['reviewed_at'] != null
          ? DateTime.tryParse(json['reviewed_at'].toString())
          : null,
      rejectionReason: json['rejection_reason'] as String?,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'service_categories': serviceCategories,
      'skills_description': skillsDescription,
      'experience_years': experienceYears,
      'service_area': serviceArea,
      'certificate_details': certificateDetails,
      'profile_photo_url': profilePhotoUrl,
      'verification_status': verificationStatus.toDbString(),
      'reviewed_at': reviewedAt?.toIso8601String(),
      'rejection_reason': rejectionReason,
    };
  }
}

class UserModel {
  final String id;
  final String firebaseUid;
  final String phoneNumber;
  final String fullName;
  final String? email;
  final UserRole role;
  final bool isActive;
  final CustomerProfile? customerProfile;
  final WorkerProfile? workerProfile;
  final DateTime? createdAt;

  UserModel({
    required this.id,
    required this.firebaseUid,
    required this.phoneNumber,
    required this.fullName,
    this.email,
    required this.role,
    this.isActive = true,
    this.customerProfile,
    this.workerProfile,
    this.createdAt,
  });

  factory UserModel.fromJson(Map<String, dynamic> json) {
    return UserModel(
      id: json['id']?.toString() ?? '',
      firebaseUid: json['firebase_uid']?.toString() ?? '',
      phoneNumber: json['phone_number']?.toString() ?? '',
      fullName: json['full_name']?.toString() ?? '',
      email: json['email'] as String?,
      role: UserRole.fromString(json['role'] as String?),
      isActive: json['is_active'] as bool? ?? true,
      customerProfile: json['customer_profile'] != null
          ? CustomerProfile.fromJson(json['customer_profile'])
          : null,
      workerProfile: json['worker_profile'] != null
          ? WorkerProfile.fromJson(json['worker_profile'])
          : null,
      createdAt: json['created_at'] != null
          ? DateTime.tryParse(json['created_at'].toString())
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'firebase_uid': firebaseUid,
      'phone_number': phoneNumber,
      'full_name': fullName,
      'email': email,
      'role': role.toDbString(),
      'is_active': isActive,
      'customer_profile': customerProfile?.toJson(),
      'worker_profile': workerProfile?.toJson(),
      'created_at': createdAt?.toIso8601String(),
    };
  }
}
