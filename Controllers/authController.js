const jwt = require('jsonwebtoken');
const User = require('../Models/User');
const AppError = require('../utils/appError');
const crypto = require('crypto');
const sendEmail = require('../utils/sendEmail');

const createSendToken = (user, statusCode, res) => {
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  });

  const cookieOptions = {
    expires: new Date(
      Date.now() + process.env.JWT_COOKIE_EXPIRES_IN * 24 * 60 * 60 * 1000,
    ),
    httpOnly: true,
  };

  if (process.env.NODE_ENV === 'production') cookieOptions.secure = true;

  res.cookie('jwt', token, cookieOptions);

  user.password = undefined;

  res.status(statusCode).json({
    status: 'success',
    token,
    data: {
      user,
    },
  });
};

exports.signup = async (req, res, next) => {
  try {
    const { name, email, password, passwordConfirm, phone } = req.body;
    const newUser = await User.create({
      name,
      email,
      password,
      passwordConfirm,
      phone,
      role: 'client',
    });

    createSendToken(newUser, 201, res);
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return next(new AppError('Please provide email and password', 400));
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.correctPassword(password, user.password))) {
      return next(new AppError('Incorrect Email Or Password', 401));
    }

    createSendToken(user, 200, res);
  } catch (err) {
    next(err);
  }
};

exports.updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, password, passwordConfirm } = req.body;
    if (!currentPassword || !password || !passwordConfirm) {
      return next(
        new AppError('Please provide your current password and confirm the new password.', 400),
      );
    }
    if (password !== passwordConfirm) {
      return next(new AppError('New password and confirmation do not match.', 400));
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user || !(await user.correctPassword(currentPassword, user.password))) {
      return next(new AppError('Your current password is incorrect.', 401));
    }

    user.password = password;
    user.passwordConfirm = passwordConfirm;
    await user.save();
    createSendToken(user, 200, res);
  } catch (error) {
    next(error);
  }
};

exports.logout = async (req, res, next) => {
  try {
    res.cookie('jwt', 'loggedout', {
      expires: new Date(Date.now() + 10 * 1000),
      httpOnly: true,
    });
    res.status(200).json({ status: 'success' });
  } catch (err) {
    next(err);
  }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.body.email });
    if (!user) {
      return next(new AppError('There is no user with email address.', 404));
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.passwordResetToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');
    user.passwordResetExpires = Date.now() + 10 * 60 * 1000;
    await user.save({ validateBeforeSave: false });

    const resetURL = `${process.env.CLIENT_URL}/reset-password/${resetToken}`;
    await sendEmail({
      email: user.email,
      subject: 'Reset your PAPAYA password',
      message: [
        'Reset your PAPAYA password',
        '',
        'We received a request to reset the password for your account.',
        `Use this link within 10 minutes: ${resetURL}`,
        '',
        "If you didn't request this change, you can safely ignore this email.",
      ].join('\n'),
      html: `
        <!doctype html>
        <html lang="en">
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <title>Reset your PAPAYA password</title>
          </head>
          <body style="margin:0;padding:0;background:#f5f2e9;font-family:Arial,Helvetica,sans-serif;color:#302f27;">
            <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
              Use this secure link to reset your PAPAYA account password.
            </div>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f2e9;padding:36px 16px;">
              <tr><td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fffdf8;border:1px solid #e8e1d2;border-radius:20px;overflow:hidden;">
                  <tr><td style="height:7px;background:#536638;font-size:0;line-height:0;">&nbsp;</td></tr>
                  <tr><td style="padding:30px 34px 10px;text-align:center;">
                    <div style="font-family:Georgia,'Times New Roman',serif;font-size:27px;font-weight:bold;letter-spacing:3px;color:#38482b;">PAPAYA</div>
                    <div style="margin-top:5px;font-size:11px;letter-spacing:1.5px;color:#858678;">NATURALLY GOOD</div>
                  </td></tr>
                  <tr><td style="padding:24px 34px 34px;">
                    <p style="margin:0 0 10px;font-size:12px;font-weight:bold;letter-spacing:1.6px;text-transform:uppercase;color:#a2764d;">Account security</p>
                    <h1 style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:29px;line-height:1.25;color:#302f27;">Reset your password</h1>
                    <p style="margin:0 0 24px;font-size:15px;line-height:1.7;color:#68675d;">We received a request to reset the password for your PAPAYA account. Use the button below to choose a new password.</p>
                    <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto 24px;"><tr><td align="center" bgcolor="#536638" style="border-radius:11px;">
                      <a href="${resetURL}" style="display:inline-block;padding:15px 28px;border:1px solid #536638;border-radius:11px;color:#ffffff;text-decoration:none;font-size:14px;font-weight:bold;">Reset my password</a>
                    </td></tr></table>
                    <p style="margin:0 0 8px;text-align:center;font-size:12px;line-height:1.6;color:#858678;">This link expires in <strong style="color:#536638;">10 minutes</strong>.</p>
                    <p style="margin:18px 0 0;padding-top:18px;border-top:1px solid #eeeae0;font-size:12px;line-height:1.7;color:#858678;">If you didn’t request a password reset, you can safely ignore this email. Your password will stay the same.</p>
                    <p style="margin:14px 0 0;font-size:11px;line-height:1.6;color:#9a998d;">If the button doesn’t work, copy and paste this link into your browser:<br><a href="${resetURL}" style="color:#536638;word-break:break-all;">${resetURL}</a></p>
                  </td></tr>
                  <tr><td style="padding:17px 24px;background:#f8f6ef;text-align:center;font-size:11px;color:#929185;">PAPAYA STORE · Naturally good, every day.</td></tr>
                </table>
                <p style="margin:18px 0 0;font-size:10px;color:#a09e92;">This is an automated account security email. Please don’t reply to this message.</p>
              </td></tr>
            </table>
          </body>
        </html>`,
    });

    res.status(200).json({
      status: 'success',
      message: 'Reset link sent to your email.',
    });
  } catch (err) {
    next(err);
  }
};
exports.resetPassword = async (req, res, next) => {
  try {
    const { password, passwordConfirm } = req.body;
    if (!password || !passwordConfirm) {
      return next(
        new AppError('Please provide password and passwordConfirm', 400),
      );
    }

    const hashedToken = crypto
      .createHash('sha256')
      .update(req.params.token)
      .digest('hex');

    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() },
    });

    if (!user) {
      return next(new AppError('Token is invalid or has expired', 400));
    }

    user.password = password;
    user.passwordConfirm = passwordConfirm;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    createSendToken(user, 200, res);
  } catch (err) {
    next(err);
  }
};
