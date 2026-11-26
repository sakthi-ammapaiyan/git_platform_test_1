-- Sakthi Seva – Cooperative Gig Services Platform
-- PostgreSQL Database Schema

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Role Enumeration
DO $$ BEGIN
    CREATE TYPE user_role_enum AS ENUM ('customer', 'worker', 'admin', 'helpline');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Worker Verification Status
DO $$ BEGIN
    CREATE TYPE verification_status_enum AS ENUM ('pending', 'approved', 'rejected');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Service Booking Status
DO $$ BEGIN
    CREATE TYPE booking_status_enum AS ENUM ('requested', 'assigned', 'in_progress', 'completed', 'cancelled');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 1. Users Table (Core Identity)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    firebase_uid VARCHAR(128) UNIQUE NULL,
    phone_number VARCHAR(20) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NULL,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(120) NULL,
    role user_role_enum NOT NULL DEFAULT 'customer',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    token_version INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_firebase_uid ON users(firebase_uid);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone_unique ON users(phone_number);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- 2. Customer Profiles Table
CREATE TABLE IF NOT EXISTS customer_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    address VARCHAR(255) NOT NULL,
    city VARCHAR(100) NOT NULL,
    latitude DOUBLE PRECISION NULL,
    longitude DOUBLE PRECISION NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- 3. Worker Profiles Table
CREATE TABLE IF NOT EXISTS worker_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    service_categories JSONB NOT NULL, -- e.g. ["Electrician", "Plumber"]
    skills_description TEXT NOT NULL,
    experience_years INTEGER NOT NULL DEFAULT 0,
    service_area VARCHAR(255) NOT NULL,
    certificate_details VARCHAR(255) NULL,
    profile_photo_url VARCHAR(512) NULL,
    verification_status verification_status_enum NOT NULL DEFAULT 'pending',
    reviewed_at TIMESTAMP WITH TIME ZONE NULL,
    rejection_reason VARCHAR(255) NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_worker_status ON worker_profiles(verification_status);
CREATE INDEX IF NOT EXISTS idx_worker_categories ON worker_profiles USING GIN (service_categories);

-- 4. Service Bookings Table
CREATE TABLE IF NOT EXISTS service_bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES users(id),
    worker_id UUID NULL REFERENCES users(id),
    service_category VARCHAR(64) NOT NULL,
    booking_time TIMESTAMP WITH TIME ZONE NOT NULL,
    status booking_status_enum NOT NULL DEFAULT 'requested',
    address VARCHAR(255) NOT NULL,
    total_amount DOUBLE PRECISION NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- 5. Audit & Compliance Logs Table
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    action VARCHAR(100) NOT NULL,
    actor_id VARCHAR(128) NOT NULL,
    details JSONB NULL,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_logs(timestamp);

-- 6. OTP Verification Table
CREATE TABLE IF NOT EXISTS otp_verifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    phone_number VARCHAR(20) NOT NULL,
    otp_hash VARCHAR(255) NOT NULL,
    purpose VARCHAR(32) NOT NULL DEFAULT 'registration',
    attempts INTEGER NOT NULL DEFAULT 0,
    is_used BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    resend_available_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_otp_phone_purpose ON otp_verifications(phone_number, purpose);

-- 7. Revoked Tokens Table (Logout / Server-side Blacklist)
CREATE TABLE IF NOT EXISTS revoked_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    token_jti VARCHAR(128) UNIQUE NOT NULL,
    revoked_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_revoked_tokens_jti ON revoked_tokens(token_jti);

-- 8. Worker Certificates Table (Skill Certificate Verification System)
CREATE TABLE IF NOT EXISTS worker_certificates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    worker_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    worker_profile_id UUID NULL REFERENCES worker_profiles(id) ON DELETE SET NULL,
    skill_id UUID NULL REFERENCES skills(id) ON DELETE SET NULL,
    skill_name VARCHAR(100) NOT NULL,
    certificate_name VARCHAR(150) NOT NULL,
    certificate_id VARCHAR(100) NOT NULL,
    issuing_organization VARCHAR(150) NOT NULL,
    issue_date DATE NULL,
    expiry_date DATE NULL,
    document_url VARCHAR(1024) NOT NULL,
    file_type VARCHAR(64) NOT NULL DEFAULT 'application/pdf',
    file_size_bytes INTEGER NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'pending',
    verified_by_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    verification_date TIMESTAMP WITH TIME ZONE NULL,
    admin_notes TEXT NULL,
    rejection_reason TEXT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_worker_certificates_worker ON worker_certificates(worker_id);
CREATE INDEX IF NOT EXISTS idx_worker_certificates_status ON worker_certificates(status);
CREATE INDEX IF NOT EXISTS idx_worker_certificates_cert_id ON worker_certificates(certificate_id);
