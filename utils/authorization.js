const jwt = require('jsonwebtoken');
const User = require('../Models/User');
const AppError = require('./appError');

// 1. Protect: Check if user is logged in
exports.protect = async (req, res, next) => {
  try {
    let token;

    // Get token from Authorization header
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer')
    ) {
      token = req.headers.authorization.split(' ')[1];
    }
    // Or get token from cookies
    else if (req.cookies?.jwt) {
      token = req.cookies.jwt;
    }

    if (!token) {
      return next(
        new AppError('You are not logged in! Please login first.', 401),
      );
    }

    // Verify JWT token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Check if user still exists
    const currentUser = await User.findById(decoded.id);

    if (!currentUser) {
      return next(
        new AppError('The user belonging to this token no longer exists.', 401),
      );
    }

    // Check if user changed password after token was issued
    if (
      currentUser.changedPasswordAfter &&
      currentUser.changedPasswordAfter(decoded.iat)
    ) {
      return next(
        new AppError('Password changed recently! Please login again.', 401),
      );
    }

    // Grant access to protected route
    req.user = currentUser;

    next();
  } catch (err) {
    next(err);
  }
};

// 2. isAdmin: Check if user is admin
exports.isAdmin = (req, res, next) => {
  if (!req.user || !['admin', 'owner'].includes(req.user.role)) {
    return next(
      new AppError('You do not have permission to perform this action.', 403),
    );
  }

  next();
};
