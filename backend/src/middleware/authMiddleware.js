const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_taskstream_2026';

// Shared blacklist store
const revokedTokens = new Set();

/**
 * Revoke a token explicitly
 */
const revokeToken = (token) => {
  if (token) revokedTokens.add(token);
};

/**
 * Authenticate incoming requests using Bearer JWT Token
 */
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access token required. Please log in.'
    });
  }

  if (revokedTokens.has(token)) {
    return res.status(401).json({
      success: false,
      message: 'This session has been revoked. Please log in again.'
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token. Access denied.'
    });
  }
};

/**
 * Role-Based Access Control Middleware Generator
 * @param  {...string} roles Allowed roles (e.g. 'customer', 'worker', 'admin', 'helpline')
 */
const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Requires one of [${roles.join(', ')}] permissions. Current role: ${req.user.role}.`
      });
    }

    next();
  };
};

module.exports = {
  authenticateToken,
  authorizeRoles,
  revokeToken
};
