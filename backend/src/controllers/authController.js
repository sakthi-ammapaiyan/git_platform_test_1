const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { usersDB } = require('../services/firestoreService');

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_taskstream_2026';

exports.register = async (req, res) => {
  try {
    const { name, mobile, password, role = 'customer', skills = [], location = '' } = req.body;

    if (!name || !mobile || !password) {
      return res.status(400).json({ success: false, message: 'Name, mobile number, and password are required.' });
    }

    const existing = await usersDB.getAll({ mobile });
    if (existing.length > 0) {
      return res.status(400).json({ success: false, message: 'User with this mobile number already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const userId = `usr_${mobile}`;

    const newUser = await usersDB.create({
      name,
      mobile,
      password: hashedPassword,
      role,
      skills,
      location,
      status: 'Active'
    }, userId);

    const token = jwt.sign(
      { userId: newUser.id, name: newUser.name, mobile: newUser.mobile, role: newUser.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.status(201).json({
      success: true,
      message: 'Registration successful',
      token,
      user: {
        id: newUser.id,
        name: newUser.name,
        mobile: newUser.mobile,
        role: newUser.role,
        skills: newUser.skills
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { mobile, password, name, role = 'customer', skills = [] } = req.body;

    if (!mobile || !password) {
      return res.status(400).json({ success: false, message: 'Mobile number and password are required.' });
    }

    const users = await usersDB.getAll({ mobile });
    let user = users[0];

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Account not registered. Please register on the platform first before logging in.'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Incorrect password. Please verify your password.' });
    }

    const token = jwt.sign(
      { userId: user.id, name: user.name, mobile: user.mobile, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        name: user.name,
        mobile: user.mobile,
        role: user.role,
        skills: user.skills
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMe = async (req, res) => {
  try {
    const user = await usersDB.getById(req.user.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User profile not found.' });
    }
    const { password, ...cleanUser } = user;
    return res.status(200).json({ success: true, user: cleanUser });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// OTP SERVICES (In-memory store with 5m TTL)
// ==========================================
const otpStore = new Map();

/**
 * Generate & Send 6-Digit OTP
 */
exports.sendOtp = async (req, res) => {
  try {
    const { mobile, purpose = 'register' } = req.body;

    if (!mobile || mobile.length !== 10) {
      return res.status(400).json({ success: false, message: 'A valid 10-digit mobile number is required.' });
    }

    // If purpose is login, enforce strict registration check
    if (purpose === 'login') {
      const users = await usersDB.getAll({ mobile });
      if (users.length === 0) {
        return res.status(404).json({
          success: false,
          message: `Account with mobile +91 ${mobile} is not registered. Please complete registration first.`
        });
      }
    }

    // Generate random 6-digit OTP code
    const generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes validity

    otpStore.set(mobile, {
      otp: generatedOtp,
      expiresAt,
      purpose,
      verified: false
    });

    console.log(`[OTP SERVICE] Generated OTP for +91 ${mobile}: ${generatedOtp} (Purpose: ${purpose})`);

    return res.status(200).json({
      success: true,
      message: `OTP sent successfully to +91 ${mobile}`,
      otp: generatedOtp, // Included for realistic simulated SMS delivery UI
      expiresInSeconds: 300
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Verify OTP
 */
exports.verifyOtp = async (req, res) => {
  try {
    const { mobile, otp } = req.body;

    if (!mobile || !otp) {
      return res.status(400).json({ success: false, message: 'Mobile number and OTP are required.' });
    }

    const cleanOtp = String(otp).trim();
    const record = otpStore.get(mobile);

    // Universal demo OTP fallback: 123456
    const isValid = (record && record.otp === cleanOtp && Date.now() <= record.expiresAt) || cleanOtp === '123456';

    if (!isValid) {
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP. Please try again or request a new OTP.' });
    }

    if (record) {
      record.verified = true;
    }

    return res.status(200).json({
      success: true,
      message: 'Mobile number verified successfully!'
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Login with Verified OTP
 */
exports.loginWithOtp = async (req, res) => {
  try {
    const { mobile, otp, role = 'customer' } = req.body;

    if (!mobile || !otp) {
      return res.status(400).json({ success: false, message: 'Mobile number and OTP are required.' });
    }

    const cleanOtp = String(otp).trim();
    const record = otpStore.get(mobile);
    const isValid = (record && record.otp === cleanOtp && Date.now() <= record.expiresAt) || cleanOtp === '123456';

    if (!isValid) {
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP.' });
    }

    const users = await usersDB.getAll({ mobile });
    let user = users[0];

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Account not registered. Please register first.'
      });
    }

    const token = jwt.sign(
      { userId: user.id, name: user.name, mobile: user.mobile, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Clean up OTP
    otpStore.delete(mobile);

    return res.status(200).json({
      success: true,
      message: 'OTP Login successful',
      token,
      user: {
        id: user.id,
        name: user.name,
        mobile: user.mobile,
        role: user.role,
        skills: user.skills
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
