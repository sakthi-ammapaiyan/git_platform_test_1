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
